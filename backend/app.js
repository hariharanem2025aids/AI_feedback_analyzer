import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';

import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import productRoutes from './routes/productRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { getGeminiEmbeddingModel, getGeminiModel, isAiConfigured } from './services/aiService.js';
import { isPineconeConfigured } from './services/pineconeService.js';

export const createApp = () => {
  const app = express();

  app.use(helmet());

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        const isLocalDevOrigin =
          process.env.NODE_ENV !== 'production' &&
          origin &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          allowedOrigins.includes('*') ||
          isLocalDevOrigin
        ) {
          return callback(null, true);
        }
        return callback(new Error('CORS policy: origin not allowed'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (req, res) => {
    const dbReadyState = mongoose.connection.readyState;
    const dbStatusMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        database: dbStatusMap[dbReadyState] || 'unknown',
        aiProvider: 'gemini',
        aiModel: getGeminiModel(),
        aiEmbeddingModel: getGeminiEmbeddingModel(),
        geminiConfigured: isAiConfigured(),
        aiConfigured: isAiConfigured(),
        pineconeConfigured: isPineconeConfigured(),
        pineconeIndex: process.env.PINECONE_INDEX?.trim() || null,
        jwtConfigured: Boolean(process.env.JWT_SECRET?.trim()),
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

