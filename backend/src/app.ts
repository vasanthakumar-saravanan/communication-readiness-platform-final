import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { router } from './routes';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import { requestIdMiddleware } from './middleware/requestId';

const app = express();

// Behind the HTTPS reverse proxy (Caddy → nginx) req.ip / req.protocol must come
// from X-Forwarded-* — otherwise every client looks like the proxy.
if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);

// Add request ID to all requests for log correlation (CR-004)
app.use(requestIdMiddleware);

app.use(helmet());
// CORS_ORIGIN may list several origins, comma-separated (e.g. the site and an Amplify preview)
const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean);
app.use(cors({ origin: allowedOrigins.length > 1 ? allowedOrigins : allowedOrigins[0] }));
app.use(express.json());
app.use(morgan('dev'));

// Apply general rate limiting to all API routes (BE-004)
app.use('/api', apiRateLimiter);

app.use('/api', router);

app.use(errorHandler);

export default app;
