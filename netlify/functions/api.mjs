import serverless from 'serverless-http';
import { createApp } from '../../server/app.ts';
import { initStore } from '../../server/store.ts';

const expressHandler = serverless(createApp());
const functionPrefix = '/.netlify/functions/api';

export const handler = async (event, context) => {
  await initStore();

  const path = event.path ?? '/';
  const normalizedPath = path.startsWith(functionPrefix)
    ? `/api${path.slice(functionPrefix.length) || '/'}`
    : path;

  return expressHandler({ ...event, path: normalizedPath }, context);
};
