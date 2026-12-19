import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createApp } from './server/app.ts';
import { closeDb } from './server/db.ts';
import { initStore } from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap() {
  // Konek ke PostgreSQL + jalankan migrasi skema SEBELUM server menerima request.
  await initStore();
  console.log('PostgreSQL terhubung, skema siap.');

  const app = createApp();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res, next) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        next();
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SATURIA server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      closeDb().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start SATURIA server:', err);
  process.exit(1);
});
