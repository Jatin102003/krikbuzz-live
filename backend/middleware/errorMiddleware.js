import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error.';
  let details = err.details || null;

  // Mongoose duplicate key error
  if (err?.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length
      ? `Duplicate value for ${fields.join(', ')}.`
      : 'A record with these unique fields already exists.';
  } else if (err?.name === 'ValidationError') {
    statusCode = 400;
    const issues = Object.values(err.errors || {}).map((e) => e.message);
    message = issues[0] || 'Database validation failed.';
    details = issues;
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path || 'field'}.`;
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body.';
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body exceeds maximum allowed size.';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      message: err.message,
      ...(env.isProduction ? {} : { stack: err.stack }),
    });
  } else {
    logger.warn('Operational request error', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      message,
    });
  }

  const payload = {
    error: statusCode >= 500 && env.isProduction ? 'Internal server error.' : message,
    message: statusCode >= 500 && env.isProduction ? 'Internal server error.' : message,
  };

  if (details && !(statusCode >= 500 && env.isProduction)) {
    payload.details = details;
  }

  if (!env.isProduction && statusCode >= 500 && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
