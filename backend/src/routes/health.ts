import { Router } from 'express';
import { env } from '../config/env';
import { healthRateLimiter } from '../middleware/rateLimiter';

export const healthRouter = Router();

healthRouter.get('/', healthRateLimiter, (_req, res) => {
  res.json({
    status: 'ok',
    service: 'backend',
    env: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});
