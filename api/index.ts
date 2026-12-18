import type { IncomingMessage, ServerResponse } from 'node:http';
import { getApp } from '../server.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  return app(req as never, res as never);
}
