import AppError from '../utils/AppError.js';
import { generateEmbedding, isAiConfigured } from './aiService.js';

const indexMetaCache = new Map();
const DEFAULT_INDEX_NAME = 'feedback-analyzer';
const DEFAULT_DIMENSION = 768;

export const isPineconeConfigured = () => Boolean(process.env.PINECONE_API_KEY?.trim());

const getNamespace = () => process.env.PINECONE_NAMESPACE?.trim() || 'feedback';

const normalizeHost = (rawHost) => rawHost.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

const getPineconeApiKey = () => {
  const apiKey = process.env.PINECONE_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      'PINECONE_API_KEY is not configured. Add it to backend/.env to enable Pinecone vector search.',
      503
    );
  }
  return apiKey;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const describeIndex = async (apiKey, indexName) => {
  const response = await fetch(`https://api.pinecone.io/indexes/${encodeURIComponent(indexName)}`, {
    headers: { 'Api-Key': apiKey },
  });
  const payload = await response.json().catch(() => ({}));
  return { response, payload };
};

const listIndexes = async (apiKey) => {
  const response = await fetch('https://api.pinecone.io/indexes', {
    headers: { 'Api-Key': apiKey },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
    throw new AppError(`Failed to list Pinecone indexes: ${errMsg}`, 502);
  }
  return Array.isArray(payload.indexes) ? payload.indexes : [];
};

const createDefaultIndex = async (apiKey, indexName) => {
  const response = await fetch('https://api.pinecone.io/indexes', {
    method: 'POST',
    headers: {
      'Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: indexName,
      dimension: DEFAULT_DIMENSION,
      metric: 'cosine',
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1',
        },
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 409) {
    const errMsg = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
    throw new AppError(`Failed to create Pinecone index "${indexName}": ${errMsg}`, 502);
  }

  for (let attempt = 0; attempt < 15; attempt += 1) {
    const { response: descRes, payload: desc } = await describeIndex(apiKey, indexName);
    if (descRes.ok && desc?.host && desc?.status?.ready) {
      return desc;
    }
    await wait(2000);
  }

  const { payload: finalDesc } = await describeIndex(apiKey, indexName);
  return finalDesc;
};

/**
 * Resolve Pinecone index host and expected vector dimension.
 * Works automatically with only PINECONE_API_KEY by discovering or creating a default index.
 */
const resolveIndexMeta = async () => {
  const apiKey = getPineconeApiKey();
  const explicitHost = process.env.PINECONE_HOST?.trim();
  const explicitIndex = process.env.PINECONE_INDEX?.trim();
  const cacheKey = `${explicitIndex || 'auto'}:${explicitHost || ''}`;

  if (indexMetaCache.has(cacheKey)) {
    return indexMetaCache.get(cacheKey);
  }

  if (explicitHost && !explicitIndex) {
    const meta = { host: normalizeHost(explicitHost), dimension: DEFAULT_DIMENSION };
    indexMetaCache.set(cacheKey, meta);
    return meta;
  }

  let indexInfo = null;
  if (explicitIndex) {
    const { response, payload } = await describeIndex(apiKey, explicitIndex);
    if (response.ok && payload?.host) {
      indexInfo = payload;
    } else if (response.status === 404) {
      indexInfo = await createDefaultIndex(apiKey, explicitIndex);
    } else if (!explicitHost) {
      const errMsg = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
      throw new AppError(`Failed to resolve Pinecone index "${explicitIndex}": ${errMsg}`, 502);
    }
  } else {
    const existing = await listIndexes(apiKey);
    const readyOrFirst = existing.find((idx) => idx?.status?.ready) || existing[0];
    indexInfo = readyOrFirst || (await createDefaultIndex(apiKey, DEFAULT_INDEX_NAME));
  }

  const host = normalizeHost(explicitHost || indexInfo?.host || '');
  if (!host) {
    throw new AppError('Pinecone index did not return a host URL yet. Please retry in a moment.', 502);
  }

  const meta = {
    host,
    dimension: Number.isInteger(indexInfo?.dimension) ? indexInfo.dimension : DEFAULT_DIMENSION,
  };
  indexMetaCache.set(cacheKey, meta);
  return meta;
};

const pineconeDataRequest = async (path, body) => {
  const apiKey = getPineconeApiKey();
  const { host } = await resolveIndexMeta();

  const response = await fetch(`https://${host}${path}`, {
    method: 'POST',
    headers: {
      'Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = payload?.message || payload?.error?.message || `HTTP ${response.status}`;
    throw new AppError(`Pinecone request failed: ${errMsg}`, 502);
  }

  return payload;
};

const buildFeedbackDocumentText = (feedback) => {
  const productName = feedback.productId?.name || '';
  const categoryName = feedback.categoryId?.name || '';
  return [
    productName ? `Product: ${productName}` : '',
    categoryName ? `Category: ${categoryName}` : '',
    `Rating: ${feedback.rating}/5`,
    `Sentiment: ${feedback.sentiment || 'Pending'}`,
    `Title: ${feedback.title}`,
    `Description: ${feedback.description}`,
  ]
    .filter(Boolean)
    .join('\n');
};

/**
 * Embed a feedback record with Gemini and upsert its vector into Pinecone.
 */
export const upsertFeedbackVector = async (feedback) => {
  if (!isPineconeConfigured() || !isAiConfigured()) {
    return { skipped: true };
  }

  const { dimension } = await resolveIndexMeta();
  const values = await generateEmbedding(buildFeedbackDocumentText(feedback), dimension);

  const metadata = {
    feedbackId: String(feedback._id),
    productId: String(feedback.productId?._id || feedback.productId || ''),
    productName: String(feedback.productId?.name || ''),
    categoryId: String(feedback.categoryId?._id || feedback.categoryId || ''),
    categoryName: String(feedback.categoryId?.name || ''),
    sentiment: String(feedback.sentiment || 'Pending'),
    rating: Number(feedback.rating || 0),
    title: String(feedback.title || '').slice(0, 200),
  };

  await pineconeDataRequest('/vectors/upsert', {
    namespace: getNamespace(),
    vectors: [
      {
        id: String(feedback._id),
        values,
        metadata,
      },
    ],
  });

  return { skipped: false, id: String(feedback._id) };
};

/**
 * Embed a natural-language query with Gemini and search Pinecone for matching feedback IDs.
 */
export const querySimilarFeedback = async ({
  queryText,
  topK = 8,
  productId = null,
  categoryId = null,
  sentiment = null,
}) => {
  if (!isPineconeConfigured()) {
    throw new AppError(
      'Pinecone is not configured. Add PINECONE_API_KEY to backend/.env.',
      503
    );
  }
  if (!isAiConfigured()) {
    throw new AppError(
      'GEMINI_API_KEY is required to generate query embeddings for Pinecone search.',
      503
    );
  }

  const { dimension } = await resolveIndexMeta();
  const vector = await generateEmbedding(queryText, dimension);

  const filter = {};
  if (productId) filter.productId = { $eq: String(productId) };
  if (categoryId) filter.categoryId = { $eq: String(categoryId) };
  if (sentiment) filter.sentiment = { $eq: String(sentiment) };

  const body = {
    namespace: getNamespace(),
    vector,
    topK: Math.min(25, Math.max(1, Number(topK) || 8)),
    includeMetadata: true,
    ...(Object.keys(filter).length > 0 ? { filter } : {}),
  };

  const result = await pineconeDataRequest('/query', body);
  return (result.matches || []).map((match) => ({
    feedbackId: match.id,
    score: Number((match.score || 0).toFixed(4)),
    metadata: match.metadata || {},
  }));
};

/**
 * Remove a feedback vector from Pinecone when the feedback record is deleted.
 */
export const deleteFeedbackVector = async (feedbackId) => {
  if (!isPineconeConfigured()) {
    return { skipped: true };
  }

  await pineconeDataRequest('/vectors/delete', {
    namespace: getNamespace(),
    ids: [String(feedbackId)],
  });

  return { skipped: false };
};
