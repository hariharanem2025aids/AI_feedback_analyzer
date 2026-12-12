import AppError from '../utils/AppError.js';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_EMBEDDING_MODEL = 'gemini-embedding-001';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const ALLOWED_SENTIMENTS = new Set(['Positive', 'Negative', 'Neutral']);

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY?.trim());

export const getGeminiModel = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

export const getGeminiEmbeddingModel = () =>
  process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;

const getGeminiApiKey = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      'GEMINI_API_KEY is not configured. Add your Google Gemini API key to backend/.env to enable AI features.',
      503
    );
  }
  return apiKey;
};

const extractJsonObject = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    throw new AppError('Gemini returned an empty response.', 502);
  }

  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new AppError('Gemini response could not be parsed as valid JSON.', 502);
  }
};

const callGeminiJson = async ({
  systemPrompt,
  userPrompt,
  temperature = 0.2,
  maxOutputTokens = 600,
}) => {
  const apiKey = getGeminiApiKey();
  const model = getGeminiModel();
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature,
        maxOutputTokens,
        responseMimeType: 'application/json',
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = payload?.error?.message || `Gemini API returned HTTP ${response.status}`;
    throw new AppError(`Gemini API request failed: ${errMsg}`, 502);
  }

  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  return extractJsonObject(text);
};

const normalizeSentiment = (value) => {
  if (typeof value !== 'string') return 'Neutral';
  const formatted = value.trim().charAt(0).toUpperCase() + value.trim().slice(1).toLowerCase();
  return ALLOWED_SENTIMENTS.has(formatted) ? formatted : 'Neutral';
};

const normalizeStringArray = (value, maxItems = 8) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, maxItems);
};

/**
 * Generate a vector embedding using Google Gemini's embedding endpoint.
 */
export const generateEmbedding = async (text, outputDimensionality = null) => {
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw new AppError('Text is required to generate an embedding.', 400);
  }

  const apiKey = getGeminiApiKey();
  const model = getGeminiEmbeddingModel();
  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:embedContent`;

  const body = {
    model: `models/${model}`,
    content: {
      parts: [{ text: text.trim().slice(0, 8000) }],
    },
  };

  if (Number.isInteger(outputDimensionality) && outputDimensionality > 0) {
    body.outputDimensionality = outputDimensionality;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = payload?.error?.message || `Gemini embedding API returned HTTP ${response.status}`;
    throw new AppError(`Gemini embedding failed: ${errMsg}`, 502);
  }

  const values = payload?.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new AppError('Gemini returned an empty embedding vector.', 502);
  }

  return values;
};

/**
 * Classify a single customer feedback record using Google Gemini API.
 */
export const analyzeFeedbackSentiment = async ({
  title,
  description,
  rating,
  productName = 'Unknown Product',
  categoryName = 'General',
}) => {
  const systemPrompt = [
    'You are an expert customer feedback analyst.',
    'Classify customer feedback sentiment strictly into one of: "Positive", "Negative", or "Neutral".',
    'Return ONLY a valid JSON object with keys:',
    '- "sentiment": "Positive" | "Negative" | "Neutral"',
    '- "sentimentReason": 1-2 concise sentences explaining why this sentiment was chosen.',
    '- "aiSummary": 1 concise sentence summarizing the customer\'s key point.',
  ].join('\n');

  const userPrompt = [
    `Product: ${productName}`,
    `Category: ${categoryName}`,
    `Rating: ${rating}/5`,
    `Title: ${title}`,
    `Feedback: ${description}`,
  ].join('\n');

  try {
    const parsed = await callGeminiJson({
      systemPrompt,
      userPrompt,
      temperature: 0.2,
      maxOutputTokens: 350,
    });

    return {
      sentiment: normalizeSentiment(parsed.sentiment),
      sentimentReason:
        typeof parsed.sentimentReason === 'string' && parsed.sentimentReason.trim()
          ? parsed.sentimentReason.trim()
          : 'Classified based on feedback tone and customer rating.',
      aiSummary:
        typeof parsed.aiSummary === 'string' && parsed.aiSummary.trim()
          ? parsed.aiSummary.trim()
          : title,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(`Gemini AI analysis failed: ${error.message}`, 502);
  }
};

/**
 * Analyze a batch of feedback records to find recurring complaints,
 * requested features, strengths, weaknesses, and actionable recommendations.
 */
export const summarizeFeedbackBatch = async (feedbackItems, scopeLabel = 'All Feedback') => {
  if (!Array.isArray(feedbackItems) || feedbackItems.length === 0) {
    throw new AppError('No feedback records found for the selected filter.', 400);
  }

  const sampleItems = feedbackItems.slice(0, 60).map((item, idx) => ({
    index: idx + 1,
    product: item.productId?.name || 'Product',
    category: item.categoryId?.name || 'Category',
    rating: item.rating,
    sentiment: item.sentiment,
    title: item.title,
    description: item.description.slice(0, 350),
  }));

  const systemPrompt = [
    'You are a Senior Product & CX Strategist analyzing customer feedback.',
    'Analyze the provided feedback records and return ONLY a valid JSON object with these exact keys:',
    '- "overallSummary": 2-3 sentences summarizing overall customer sentiment and key themes.',
    '- "recurringIssues": array of objects (up to 6), each with:',
    '    - "title": short issue label (e.g., "Delivery Delays")',
    '    - "summary": 1-2 sentences describing the recurring complaint',
    '    - "recommendation": 1-2 sentences giving an actionable business fix',
    '    - "severity": "High" | "Medium" | "Low"',
    '- "requestedFeatures": array of concise strings (up to 6) of features or enhancements customers asked for.',
    '- "strengths": array of concise strings (up to 6) of what customers praise.',
    '- "weaknesses": array of concise strings (up to 6) of product/service pain points.',
    '- "recommendations": array of concise, prioritized action items (up to 6).',
    'Base everything strictly on the provided feedback records.',
  ].join('\n');

  const userPrompt = `Scope: ${scopeLabel}\nTotal Records Analyzed: ${sampleItems.length}\nFeedback Data:\n${JSON.stringify(sampleItems)}`;

  try {
    const parsed = await callGeminiJson({
      systemPrompt,
      userPrompt,
      temperature: 0.3,
      maxOutputTokens: 1600,
    });

    const recurringIssues = Array.isArray(parsed.recurringIssues)
      ? parsed.recurringIssues
        .filter((issue) => issue && typeof issue === 'object' && issue.title)
        .slice(0, 6)
        .map((issue) => ({
          title: String(issue.title).trim(),
          summary: String(issue.summary || 'Reported across customer feedback.').trim(),
          recommendation: String(
            issue.recommendation || 'Investigate root cause and address with product/ops team.'
          ).trim(),
          severity: ['High', 'Medium', 'Low'].includes(issue.severity) ? issue.severity : 'Medium',
        }))
      : [];

    return {
      overallSummary:
        typeof parsed.overallSummary === 'string' && parsed.overallSummary.trim()
          ? parsed.overallSummary.trim()
          : 'Analysis completed across selected customer feedback records.',
      recurringIssues,
      requestedFeatures: normalizeStringArray(parsed.requestedFeatures),
      strengths: normalizeStringArray(parsed.strengths),
      weaknesses: normalizeStringArray(parsed.weaknesses),
      recommendations: normalizeStringArray(parsed.recommendations),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(`Gemini AI summary generation failed: ${error.message}`, 502);
  }
};
