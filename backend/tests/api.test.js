import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import connectDB from '../config/db.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Feedback from '../models/Feedback.js';
import {
  assertValidObjectId,
  validateCategoryPayload,
  validateFeedbackPayload,
  validateProductPayload,
} from '../utils/validators.js';

describe('Backend Configuration & Validators', () => {
  it('connectDB throws helpful error when MONGODB_URI is missing', async () => {
    const previous = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;
    await assert.rejects(() => connectDB(), /MONGODB_URI is not set/);
    if (previous !== undefined) process.env.MONGODB_URI = previous;
  });

  it('assertValidObjectId rejects malformed IDs and accepts valid ObjectIds', () => {
    const validId = new mongoose.Types.ObjectId().toString();
    assert.doesNotThrow(() => assertValidObjectId(validId, 'feedback ID'));
    assert.throws(() => assertValidObjectId('not-an-id', 'feedback ID'), /Invalid feedback ID/);
  });

  it('validateFeedbackPayload enforces rating range and required fields', () => {
    const id = new mongoose.Types.ObjectId().toString();
    assert.doesNotThrow(() =>
      validateFeedbackPayload({
        productId: id,
        categoryId: id,
        title: 'Fast shipping',
        description: 'Arrived two days early in great packaging.',
        rating: 5,
      })
    );

    assert.throws(
      () =>
        validateFeedbackPayload({
          productId: id,
          categoryId: id,
          title: 'Hi',
          description: 'Too short',
          rating: 7,
        }),
      /Validation failed/
    );
  });

  it('validateProductPayload and validateCategoryPayload validate lengths', () => {
    const id = new mongoose.Types.ObjectId().toString();
    assert.doesNotThrow(() => validateCategoryPayload({ name: 'SaaS Tools' }));
    assert.throws(() => validateCategoryPayload({ name: 'A' }), /Validation failed/);

    assert.doesNotThrow(() => validateProductPayload({ name: 'Analytics Pro', categoryId: id }));
    assert.throws(() => validateProductPayload({ name: 'X', categoryId: 'bad' }), /Validation failed/);
  });
});

describe('Mongoose Schema Validation', () => {
  it('validates Category, Product, and Feedback schemas offline', async () => {
    const cat = new Category({ name: 'E-Commerce', description: 'Online retail platform' });
    await assert.doesNotReject(() => cat.validate());

    const prod = new Product({ name: 'Checkout Engine', categoryId: cat._id });
    await assert.doesNotReject(() => prod.validate());

    const fb = new Feedback({
      productId: prod._id,
      categoryId: cat._id,
      title: 'Delivery delays on weekend orders',
      description: 'Orders placed on Friday take 6 days to arrive.',
      rating: 2,
      sentiment: 'Negative',
    });
    await assert.doesNotReject(() => fb.validate());

    const invalidFb = new Feedback({
      productId: prod._id,
      categoryId: cat._id,
      title: 'Invalid sentiment check',
      description: 'Testing invalid enum value.',
      rating: 6,
      sentiment: 'Unknown',
    });
    await assert.rejects(() => invalidFb.validate());
  });
});

describe('Express REST API Middleware & Routes', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health returns service status without leaking secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.aiProvider, 'gemini');
    assert.equal(body.data.aiModel, 'gemini-2.5-flash');
    assert.equal(body.data.aiEmbeddingModel, 'gemini-embedding-001');
    assert.equal('geminiConfigured' in body.data, true);
    assert.equal('pineconeConfigured' in body.data, true);
    assert.equal('geminiApiKey' in body.data, false);
    assert.equal('pineconeApiKey' in body.data, false);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-endpoint`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
  });

  it('protects private feedback, product, category, AI, and dashboard routes with 401', async () => {
    const endpoints = [
      { method: 'GET', path: '/api/feedback' },
      { method: 'GET', path: '/api/products' },
      { method: 'GET', path: '/api/categories' },
      { method: 'GET', path: '/api/ai/insights' },
      { method: 'POST', path: '/api/ai/search' },
      { method: 'POST', path: '/api/ai/sync-vectors' },
      { method: 'GET', path: '/api/dashboard/stats' },
    ];

    for (const { method, path } of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    }
  });
});

