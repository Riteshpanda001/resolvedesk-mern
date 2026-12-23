const roles = require('../constants/roles');
const AppError = require('../utils/appError');

const allowedRoles = new Set(Object.values(roles));

function requireRole(...acceptedRoles) {
  if (acceptedRoles.length === 0 || acceptedRoles.some((role) => !allowedRoles.has(role))) {
    throw new Error('requireRole must be configured with valid roles.');
  }

  return (req, _res, next) => {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    if (!acceptedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}

module.exports = requireRole;
