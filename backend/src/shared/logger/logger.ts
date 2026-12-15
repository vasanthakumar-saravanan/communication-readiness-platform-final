import winston from 'winston';
import { env } from '../../config/env';

/**
 * Structured Logger Service
 * Replaces console.log with winston for production-ready logging
 *
 * OBS-001: Structured logging implementation from V2.0 backlog
 *
 * Features:
 * - JSON format in production for log aggregation
 * - Colorized console format in development
 * - Automatic timestamps
 * - Request ID support for log correlation
 * - Multiple log levels (error, warn, info, debug)
 */

const isDevelopment = env.NODE_ENV === 'development';

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  isDevelopment
    ? winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, requestId, ...meta }) => {
          const metaString = Object.keys(meta).length ? JSON.stringify(meta) : '';
          const reqId = requestId ? `[${requestId}]` : '';
          return `${timestamp} ${level} ${reqId} ${message} ${metaString}`;
        })
      )
    : winston.format.json()
);

// Create winston logger instance
const winstonLogger = winston.createLogger({
  level: isDevelopment ? 'debug' : 'info',
  format: logFormat,
  defaultMeta: { service: 'backend' },
  transports: [
    // Console transport
    new winston.transports.Console({
      stderrLevels: ['error'],
    }),
    // File transports for production
    ...(isDevelopment
      ? []
      : [
          new winston.transports.File({
            filename: 'logs/error.log',
            level: 'error',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
          }),
          new winston.transports.File({
            filename: 'logs/combined.log',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
          }),
        ]),
  ],
});

// Export logger interface that matches console API
export const logger = {
  error: (message: string, meta?: object) => {
    winstonLogger.error(message, meta);
  },
  warn: (message: string, meta?: object) => {
    winstonLogger.warn(message, meta);
  },
  info: (message: string, meta?: object) => {
    winstonLogger.info(message, meta);
  },
  debug: (message: string, meta?: object) => {
    winstonLogger.debug(message, meta);
  },
  // Create a child logger with request context
  child: (meta: object) => {
    return {
      error: (message: string, additionalMeta?: object) => {
        winstonLogger.error(message, { ...meta, ...additionalMeta });
      },
      warn: (message: string, additionalMeta?: object) => {
        winstonLogger.warn(message, { ...meta, ...additionalMeta });
      },
      info: (message: string, additionalMeta?: object) => {
        winstonLogger.info(message, { ...meta, ...additionalMeta });
      },
      debug: (message: string, additionalMeta?: object) => {
        winstonLogger.debug(message, { ...meta, ...additionalMeta });
      },
    };
  },
};

export default logger;
