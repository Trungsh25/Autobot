import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../../client/dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins
    })
  );
  app.use(express.json({ limit: '15mb' }));

  app.get('/health', (req, res) => {
    res.json({ ok: true, status: 'healthy' });
  });

  app.use('/api', apiRouter);

  if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    console.error(err);
    const isValidation = err?.name === 'ValidationError' || err?.name === 'CastError';
    const status = err.status || (isValidation ? 400 : 500);
    const message =
      status === 500 && process.env.NODE_ENV === 'production'
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error';
    res.status(status).json({ ok: false, error: message });
  });

  return app;
}
