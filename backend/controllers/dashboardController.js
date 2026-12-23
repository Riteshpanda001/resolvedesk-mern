const asyncHandler = require('../middleware/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { getDashboardStats } = require('../services/dashboardService');

exports.stats = asyncHandler(async (req, res) => {
  const stats = await getDashboardStats(req.user);
  return sendSuccess(res, { stats });
});
