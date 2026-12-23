const asyncHandler = require('../middleware/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/userService');

exports.list = asyncHandler(async (req, res) => {
  const result = await service.listUsers(req.user, {
    page: req.query.page || 1,
    limit: req.query.limit || 20,
    sortBy: req.query.sortBy || 'createdAt',
    sortOrder: req.query.sortOrder || 'desc',
    role: req.query.role,
    isActive: req.query.isActive === undefined ? undefined : req.query.isActive === 'true',
    q: req.query.q,
  });
  return sendSuccess(res, { users: result.items, pagination: result.pagination });
});

exports.get = asyncHandler(async (req, res) => {
  const user = await service.getUser(req.user, req.params.id);
  return sendSuccess(res, { user });
});

exports.create = asyncHandler(async (req, res) => {
  const user = await service.createManagedUser(req.user, req.body);
  return sendSuccess(res, { user }, 'User created.', 201);
});

exports.update = asyncHandler(async (req, res) => {
  const user = await service.updateManagedUser(req.user, req.params.id, req.body);
  return sendSuccess(res, { user }, 'User updated.');
});
