import { createApp } from './app.ts';

// Entry Vercel Function. Dibundel ke api/index.js oleh `npm run build:api`.
const app = createApp();
export default app;
