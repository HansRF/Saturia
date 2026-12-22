import express, { type Express } from 'express';
import { registerApiRoutes } from './routes.ts';

/**
 * Membuat aplikasi Express (hanya REST API). Dipakai bersama oleh:
 *  - server.ts            (dev lokal / hosting biasa, ditambah Vite atau file statis)
 *  - netlify/functions/api.mjs (Netlify Function)
 */
export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  registerApiRoutes(app);

  // Semua rute /api yang tidak dikenal -> 404 JSON.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rute API tidak ditemukan.' });
  });

  return app;
}
