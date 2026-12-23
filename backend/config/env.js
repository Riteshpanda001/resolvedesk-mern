const path = require('path');

if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
}

function positiveNumber(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number.`);
  }

  return parsed;
}

module.exports = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: positiveNumber('PORT', 5000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jsonRequestLimit: process.env.JSON_REQUEST_LIMIT || '10kb',
  authRateLimitWindowMs: positiveNumber('AUTH_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  authRateLimitMax: positiveNumber('AUTH_RATE_LIMIT_MAX', 100),
});
