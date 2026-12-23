const { isDBConnected } = require('../config/db');
const { sendError, sendSuccess } = require('../utils/apiResponse');

function getHealth(req, res) {
  if (!isDBConnected()) {
    return sendError(res, 503, 'Database unavailable.');
  }

  return sendSuccess(res, { status: 'ok', database: 'connected' });
}

module.exports = { getHealth };
