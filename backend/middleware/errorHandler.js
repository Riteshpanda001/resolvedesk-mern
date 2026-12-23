const env = require('../config/env');
const { sendError } = require('../utils/apiResponse');

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const parserError = err.type === 'entity.parse.failed';
  const duplicateKeyError = err.code === 11000;
  const mongooseValidationError = err.name === 'ValidationError' || err.name === 'CastError';
  const candidateStatus = parserError
    ? 400
    : duplicateKeyError
      ? 409
      : mongooseValidationError
        ? 400
        : err.statusCode || err.status;
  const statusCode = Number.isInteger(candidateStatus)
    && candidateStatus >= 400
    && candidateStatus <= 599
    ? candidateStatus
    : 500;
  const message = parserError
    ? 'Malformed JSON request.'
    : duplicateKeyError
      ? 'A record with this value already exists.'
      : mongooseValidationError
        ? 'Request validation failed.'
        : statusCode >= 500
          ? 'Internal server error.'
          : err.message || 'Request failed.';
  const details = statusCode < 500 ? err.details : undefined;

  if (statusCode >= 500 && env.nodeEnv === 'development') {
    console.error(err);
  }

  return sendError(res, statusCode, message, details);
}

module.exports = errorHandler;
