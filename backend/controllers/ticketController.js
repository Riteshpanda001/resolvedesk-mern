const AppError = require('../utils/appError');
const asyncHandler = require('../middleware/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const service = require('../services/ticketService');

function expectedVersion(req) {
  const header = req.get('if-match');
  if (!header) throw new AppError('If-Match is required for ticket updates.', 428);
  const match = /^(?:"(\d+)"|(\d+))$/.exec(header);
  if (!match) throw new AppError('If-Match must contain a ticket version.', 400);
  const version = Number(match[1] || match[2]);
  if (!Number.isSafeInteger(version)) throw new AppError('If-Match must contain a valid ticket version.', 400);
  return version;
}

async function respondWithTicket(res, ticket, message, statusCode = 200, additionalFields) {
  res.set('ETag', `"${ticket.__v}"`);
  const userSummaries = additionalFields || await service.ticketUserSummaries(ticket);
  return sendSuccess(res, {
    ticket: { ...ticket.toJSON(), ...userSummaries },
  }, message, statusCode);
}

exports.create = asyncHandler(async (req, res) => {
  const ticket = await service.createTicket(req.user, req.body);
  return respondWithTicket(res, ticket, 'Ticket created.', 201);
});

exports.list = asyncHandler(async (req, res) => {
  const result = await service.listTickets(req.user, {
    page: req.query.page || 1,
    limit: req.query.limit || 20,
    sortBy: req.query.sortBy || 'createdAt',
    sortOrder: req.query.sortOrder || 'desc',
    q: req.query.q,
    status: req.query.status,
    type: req.query.type,
    priority: req.query.priority,
    severity: req.query.severity,
    category: req.query.category,
  });
  return sendSuccess(res, { tickets: result.items, pagination: result.pagination });
});

exports.get = asyncHandler(async (req, res) => {
  const result = await service.getTicket(req.user, req.params.id);
  return respondWithTicket(res, result.ticket, undefined, 200, {
    createdByUser: result.createdByUser,
    assignedToUser: result.assignedToUser,
  });
});

exports.update = asyncHandler(async (req, res) => {
  const ticket = await service.updateTicket(
    req.user,
    req.params.id,
    expectedVersion(req),
    req.body,
  );
  return respondWithTicket(res, ticket, 'Ticket updated.');
});

exports.assign = asyncHandler(async (req, res) => {
  const ticket = await service.assignTicket(
    req.user,
    req.params.id,
    expectedVersion(req),
    req.body.engineerId,
  );
  return respondWithTicket(res, ticket, 'Ticket assigned.');
});

exports.changeStatus = asyncHandler(async (req, res) => {
  const ticket = await service.changeStatus(
    req.user,
    req.params.id,
    expectedVersion(req),
    req.body.status,
    req.body.resolutionNotes,
  );
  return respondWithTicket(res, ticket, 'Ticket status updated.');
});

exports.close = asyncHandler(async (req, res) => {
  const ticket = await service.closeTicket(req.user, req.params.id, expectedVersion(req));
  return respondWithTicket(res, ticket, 'Ticket closed.');
});

exports.reopen = asyncHandler(async (req, res) => {
  const ticket = await service.reopenTicket(req.user, req.params.id, expectedVersion(req));
  return respondWithTicket(res, ticket, 'Ticket reopened.');
});

exports.addComment = asyncHandler(async (req, res) => {
  const comment = await service.addComment(req.user, req.params.id, req.body.body);
  return sendSuccess(res, { comment }, 'Comment added.', 201);
});

exports.listComments = asyncHandler(async (req, res) => {
  const result = await service.listComments(
    req.user,
    req.params.id,
    req.query.page || 1,
    req.query.limit || 20,
  );
  return sendSuccess(res, { comments: result.items, pagination: result.pagination });
});

exports.listActivity = asyncHandler(async (req, res) => {
  const result = await service.listActivity(
    req.user,
    req.params.id,
    req.query.page || 1,
    req.query.limit || 20,
  );
  return sendSuccess(res, { activities: result.items, pagination: result.pagination });
});
