function sendSuccess(res, data = null, message, statusCode = 200) {
  const body = { success: true, data };
  if (message) body.message = message;
  return res.status(statusCode).json(body);
}

function sendError(res, statusCode, message, details) {
  const error = { message };
  if (details !== undefined) error.details = details;
  return res.status(statusCode).json({
    success: false,
    data: null,
    error,
  });
}

module.exports = { sendSuccess, sendError };
