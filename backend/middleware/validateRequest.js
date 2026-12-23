const { validationResult } = require('express-validator');
const AppError = require('../utils/appError');

function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const details = result.array().map(({ path, msg }) => ({ field: path, message: msg }));
    return next(new AppError('Request validation failed.', 400, details));
  }
  return next();
}

module.exports = validateRequest;
