const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/appError');
const asyncHandler = require('./asyncHandler');

module.exports = asyncHandler(async (req, _res, next) => {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    throw new AppError('Authentication required.', 401);
  }
  if (!env.jwtSecret || Buffer.byteLength(env.jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }

  let payload;
  try {
    payload = jwt.verify(match[1], env.jwtSecret, { algorithms: ['HS256'] });
  } catch (_error) {
    throw new AppError('Invalid or expired authentication token.', 401);
  }

  if (!payload || typeof payload !== 'object'
    || typeof payload.sub !== 'string'
    || !/^[a-f\d]{24}$/i.test(payload.sub)
    || !Number.isInteger(payload.exp)) {
    throw new AppError('Invalid or expired authentication token.', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new AppError('Invalid or expired authentication token.', 401);
  }

  req.user = user;
  return next();
});
