import { rateLimit } from 'express-rate-limit';

/**
 * Rate Limiter Middleware
 * Prevents brute-force attacks and API abuse on public endpoints
 *
 * BE-004: Rate limiting implementation from V2.0 backlog
 *
 * Fixed: Using named import to avoid deprecation warnings
 * Default keyGenerator now properly handles req.ip with IPv6 support
 */

// Strict rate limiter for authentication attempts (login, password reset)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window per IP
  message: {
    success: false,
    error: 'Too many authentication attempts. Please try again in 15 minutes.'
  },
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  // Skip successful requests - only count failures
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: 'Too many authentication attempts from this IP. Please try again later.',
      retryAfter: Math.ceil(((req as any).rateLimit?.resetTime || Date.now()) / 1000)
    });
  }
});

// Moderate rate limiter for registration and sensitive operations
export const registrationRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 requests per hour per IP
  message: {
    success: false,
    error: 'Too many registration attempts. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: 'Too many requests from this IP. Please try again later.',
      retryAfter: Math.ceil(((req as any).rateLimit?.resetTime || Date.now()) / 1000)
    });
  }
});

// General API rate limiter for public endpoints
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window per IP
  message: {
    success: false,
    error: 'Too many requests. Please slow down.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: 'Rate limit exceeded. Please try again later.',
      retryAfter: Math.ceil(((req as any).rateLimit?.resetTime || Date.now()) / 1000)
    });
  }
});

// Lenient rate limiter for health check and status endpoints
export const healthRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute
  standardHeaders: true,
  legacyHeaders: false
});
