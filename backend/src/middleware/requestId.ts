import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * Request ID Middleware
 * Assigns a unique ID to each request for log correlation
 *
 * CR-004: Request ID for log correlation from V2.0 backlog
 *
 * Benefits:
 * - Trace a single request across all log entries
 * - Debug production issues by following request flow
 * - Correlate errors with specific user actions
 */

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Use existing X-Request-ID from client/load balancer, or generate new one
  const requestId = (req.headers['x-request-id'] as string) || randomUUID();

  // Attach to request object
  req.requestId = requestId;

  // Send back in response headers for client-side tracing
  res.setHeader('X-Request-ID', requestId);

  next();
}
