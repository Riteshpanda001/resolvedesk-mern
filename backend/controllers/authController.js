const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const roles = require('../constants/roles');
const env = require('../config/env');
const AppError = require('../utils/appError');
const asyncHandler = require('../middleware/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const dummyPasswordHash = '$2b$12$QE58hv6NxclBXk.yWl73yO2KDOjuJvG02eDqT/a01i5bQJ8pMDZe6';

function ensureJwtConfiguration() {
  if (!env.jwtSecret || Buffer.byteLength(env.jwtSecret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }
}

function createToken(user) {
  ensureJwtConfiguration();
  return jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: env.jwtExpiresIn,
  });
}

exports.register = asyncHandler(async (req, res) => {
  const user = new User({
    name: req.body.name.trim(),
    email: req.body.email.trim().toLowerCase(),
    password: req.body.password,
    department: req.body.department.trim(),
    role: roles.EMPLOYEE,
    isActive: true,
  });
  await user.save();
  return sendSuccess(res, { user }, 'Registration successful.', 201);
});

exports.login = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email }).select('+password');
  const passwordHash = user ? user.password : dummyPasswordHash;
  const passwordMatches = await bcrypt.compare(req.body.password, passwordHash);

  if (!user || !user.isActive || !passwordMatches) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = createToken(user);
  return sendSuccess(res, {
    token,
    user: user.toJSON(),
  });
});

exports.me = (req, res) => sendSuccess(res, { user: req.user.toJSON() });
