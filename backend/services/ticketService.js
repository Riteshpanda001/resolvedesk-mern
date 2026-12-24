const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const roles = require('../constants/roles');
const ticketValues = require('../constants/tickets');
const AppError = require('../utils/appError');
const { ensureCounter, incrementCounter } = require('../utils/mongoCounter');

const TICKET_COUNTER = 'ticket-number';
const ADMIN_GUARD_COUNTER = 'active-admin-guard';
const PRIORITY_RANK = Object.freeze({ low: 1, medium: 2, high: 3, critical: 4 });
const TICKET_CREATE_FIELDS = [
  'title',
  'description',
  'type',
  'category',
  'priority',
  'severity',
  'affectedService',
];
const TICKET_UPDATE_FIELDS = [
  'title',
  'description',
  'priority',
  'severity',
  'affectedService',
];

function pickAllowedFields(input, allowedFields) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError('Request body must be a JSON object.', 400);
  }
  const unexpected = Object.keys(input).filter((key) => !allowedFields.includes(key));
  if (unexpected.length > 0) {
    throw new AppError('Request contains unsupported fields.', 400, { fields: unexpected });
  }
  return Object.fromEntries(Object.entries(input).filter(([key]) => allowedFields.includes(key)));
}

function accessibleTicketFilter(user) {
  if (user.role === roles.EMPLOYEE) return { createdBy: user._id };
  if (user.role === roles.ENGINEER) return { assignedTo: user._id };
  if (user.role === roles.ADMIN) return {};
  throw new AppError('User role is not authorized.', 403);
}

async function loadActiveUser(user, session) {
  const current = await User.findById(user._id).session(session || null);
  if (!current || !current.isActive) throw new AppError('Authentication required.', 401);
  return current;
}

async function nextTicketNumber(session) {
  const sequence = await incrementCounter(TICKET_COUNTER, session);
  return `RD-${String(sequence).padStart(6, '0')}`;
}

async function runTransaction(operation) {
  return mongoose.connection.transaction(operation);
}

async function findAccessibleTicket(id, user, session) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('A valid ticket id is required.', 400);
  }
  const currentUser = await loadActiveUser(user, session);
  user.role = currentUser.role;
  const ticket = await Ticket.findOne({
    _id: id,
    ...accessibleTicketFilter(currentUser),
  }).session(session || null);
  if (!ticket) throw new AppError('Ticket not found.', 404);
  return ticket;
}

async function writeActivity(session, ticket, actor, action, before, after) {
  await Activity.create([{
    ticket,
    actor,
    action,
    before,
    after,
  }], { session });
}

function ticketSnapshot(ticket) {
  return {
    title: ticket.title,
    description: ticket.description,
    type: ticket.type,
    category: ticket.category,
    priority: ticket.priority,
    severity: ticket.severity,
    status: ticket.status,
    assignedTo: ticket.assignedTo,
    affectedService: ticket.affectedService,
    resolutionNotes: ticket.resolutionNotes,
    resolvedAt: ticket.resolvedAt,
    closedAt: ticket.closedAt,
  };
}

function assertExpectedVersion(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new AppError('A valid If-Match ticket version is required.', 400);
  }
}

async function commitTicketMutation(session, ticket, expectedVersion, updates, actor, action, before, after) {
  const result = await Ticket.updateOne(
    { _id: ticket._id, __v: expectedVersion },
    { $set: updates, $inc: { __v: 1 } },
    { session, runValidators: true },
  );
  if (result.matchedCount !== 1) {
    throw new AppError('Ticket was changed by another request; reload and retry.', 409);
  }
  await writeActivity(session, ticket._id, actor._id, action, before, after);
  return Ticket.findById(ticket._id).session(session);
}

async function createTicket(user, input) {
  if (![roles.EMPLOYEE, roles.ADMIN].includes(user.role)) {
    throw new AppError('You do not have permission to create tickets.', 403);
  }
  const fields = pickAllowedFields(input, TICKET_CREATE_FIELDS);
  await ensureCounter(TICKET_COUNTER);
  await ensureCounter(ADMIN_GUARD_COUNTER);
  return runTransaction(async (session) => {
    await incrementCounter(ADMIN_GUARD_COUNTER, session);
    const currentUser = await User.findOne({
      _id: user._id,
      role: user.role,
      isActive: true,
    }).session(session);
    if (!currentUser) throw new AppError('Authentication required.', 401);
    const ticketNumber = await nextTicketNumber(session);
    const [ticket] = await Ticket.create([{
      ...fields,
      ticketNumber,
      status: 'open',
      createdBy: currentUser._id,
      assignedTo: null,
    }], { session });
    await writeActivity(session, ticket._id, currentUser._id, 'ticket.created', null, {
      ...ticketSnapshot(ticket),
      ticketNumber: ticket.ticketNumber,
    });
    return ticket;
  });
}

async function updateTicket(user, id, expectedVersion, updates) {
  assertExpectedVersion(expectedVersion);
  const fields = pickAllowedFields(updates, TICKET_UPDATE_FIELDS);
  if (Object.keys(fields).length === 0) {
    throw new AppError('At least one ticket field is required.', 400);
  }
  return runTransaction(async (session) => {
    const ticket = await findAccessibleTicket(id, user, session);
    if (ticket.__v !== expectedVersion) {
      throw new AppError('Ticket was changed by another request; reload and retry.', 409);
    }

    if (user.role === roles.EMPLOYEE) {
      if (String(ticket.createdBy) !== String(user._id)) {
        throw new AppError('Ticket not found.', 404);
      }
      if (!['open', 'assigned'].includes(ticket.status)) {
        throw new AppError('Ticket cannot be edited in its current status.', 409);
      }
    } else if (user.role === roles.ENGINEER) {
      if (String(ticket.assignedTo) !== String(user._id)) {
        throw new AppError('Ticket not found.', 404);
      }
      if (!['assigned', 'in_progress'].includes(ticket.status)) {
        throw new AppError('Ticket cannot be edited in its current status.', 409);
      }
    }

    const before = ticketSnapshot(ticket);
    const after = { ...before, ...fields };
    return commitTicketMutation(
      session,
      ticket,
      expectedVersion,
      fields,
      user,
      'ticket.updated',
      before,
      after,
    );
  });
}

async function assignTicket(user, id, expectedVersion, engineerId) {
  assertExpectedVersion(expectedVersion);
  if (!mongoose.Types.ObjectId.isValid(engineerId)) {
    throw new AppError('A valid engineer id is required.', 400);
  }
  await ensureCounter(ADMIN_GUARD_COUNTER);
  return runTransaction(async (session) => {
    await incrementCounter(ADMIN_GUARD_COUNTER, session);
    const currentAdmin = await User.findOne({
      _id: user._id,
      role: roles.ADMIN,
      isActive: true,
    }).session(session);
    if (!currentAdmin) throw new AppError('Administrator access is required.', 403);
    const ticket = await findAccessibleTicket(id, user, session);
    if (ticket.__v !== expectedVersion) {
      throw new AppError('Ticket was changed by another request; reload and retry.', 409);
    }
    if (!['open', 'assigned'].includes(ticket.status)) {
      throw new AppError('Only open or assigned tickets can be assigned.', 409);
    }

    const engineer = await User.findOne({
      _id: engineerId,
      role: roles.ENGINEER,
      isActive: true,
    }).session(session);
    if (!engineer) throw new AppError('An active support engineer is required.', 400);

    if (ticket.status === 'assigned' && String(ticket.assignedTo) === String(engineer._id)) {
      return ticket;
    }

    const before = ticketSnapshot(ticket);
    const status = 'assigned';
    const action = ticket.status === 'assigned' ? 'ticket.reassigned' : 'ticket.assigned';
    return commitTicketMutation(
      session,
      ticket,
      expectedVersion,
      { status, assignedTo: engineer._id },
      user,
      action,
      before,
      { ...before, status, assignedTo: engineer._id },
    );
  });
}

function assertTicketWorker(user, ticket) {
  if (![roles.ADMIN, roles.ENGINEER].includes(user.role)) {
    throw new AppError('You do not have permission to change this ticket status.', 403);
  }
  if (user.role === roles.ENGINEER && String(ticket.assignedTo) !== String(user._id)) {
    throw new AppError('Ticket not found.', 404);
  }
}

async function changeStatus(user, id, expectedVersion, status, resolutionNotes) {
  assertExpectedVersion(expectedVersion);
  if (!ticketValues.STATUSES.includes(status)) {
    throw new AppError('Ticket status is invalid.', 400);
  }
  if (!['in_progress', 'resolved'].includes(status)) {
    throw new AppError('Use the assign, close, or reopen endpoint for this status change.', 409);
  }

  return runTransaction(async (session) => {
    const ticket = await findAccessibleTicket(id, user, session);
    if (ticket.__v !== expectedVersion) {
      throw new AppError('Ticket was changed by another request; reload and retry.', 409);
    }
    assertTicketWorker(user, ticket);

    if (status === 'in_progress' && ticket.status !== 'assigned') {
      throw new AppError('Only assigned tickets can be started.', 409);
    }
    if (status === 'resolved' && ticket.status !== 'in_progress') {
      throw new AppError('Only in-progress tickets can be resolved.', 409);
    }
    if (status === 'resolved' && (!resolutionNotes || !resolutionNotes.trim())) {
      throw new AppError('Resolution notes are required to resolve a ticket.', 400);
    }

    const before = ticketSnapshot(ticket);
    const now = new Date();
    const updates = status === 'resolved'
      ? { status, resolutionNotes: resolutionNotes.trim(), resolvedAt: now }
      : { status };
    return commitTicketMutation(
      session,
      ticket,
      expectedVersion,
      updates,
      user,
      'ticket.status_changed',
      before,
      { ...before, ...updates },
    );
  });
}

async function closeTicket(user, id, expectedVersion) {
  assertExpectedVersion(expectedVersion);
  return runTransaction(async (session) => {
    const ticket = await findAccessibleTicket(id, user, session);
    if (ticket.__v !== expectedVersion) {
      throw new AppError('Ticket was changed by another request; reload and retry.', 409);
    }
    if (![roles.ADMIN, roles.EMPLOYEE].includes(user.role)) {
      throw new AppError('Only the ticket owner or an administrator may close it.', 403);
    }
    if (user.role === roles.EMPLOYEE && String(ticket.createdBy) !== String(user._id)) {
      throw new AppError('Ticket not found.', 404);
    }
    if (ticket.status !== 'resolved') {
      throw new AppError('Only resolved tickets can be closed.', 409);
    }

    const before = ticketSnapshot(ticket);
    const updates = { status: 'closed', closedAt: new Date() };
    return commitTicketMutation(
      session,
      ticket,
      expectedVersion,
      updates,
      user,
      'ticket.closed',
      before,
      { ...before, ...updates },
    );
  });
}

async function reopenTicket(user, id, expectedVersion) {
  assertExpectedVersion(expectedVersion);
  return runTransaction(async (session) => {
    const ticket = await findAccessibleTicket(id, user, session);
    if (ticket.__v !== expectedVersion) {
      throw new AppError('Ticket was changed by another request; reload and retry.', 409);
    }
    if (![roles.ADMIN, roles.EMPLOYEE].includes(user.role)) {
      throw new AppError('Only the ticket owner or an administrator may reopen it.', 403);
    }
    if (user.role === roles.EMPLOYEE && String(ticket.createdBy) !== String(user._id)) {
      throw new AppError('Ticket not found.', 404);
    }
    if (!['resolved', 'closed'].includes(ticket.status)) {
      throw new AppError('Only resolved or closed tickets can be reopened.', 409);
    }

    const before = ticketSnapshot(ticket);
    const updates = {
      status: 'open',
      assignedTo: null,
      resolutionNotes: null,
      resolvedAt: null,
      closedAt: null,
    };
    return commitTicketMutation(
      session,
      ticket,
      expectedVersion,
      updates,
      user,
      'ticket.reopened',
      before,
      { ...before, ...updates },
    );
  });
}

async function addComment(user, id, body) {
  return runTransaction(async (session) => {
    const ticket = await findAccessibleTicket(id, user, session);
    const [comment] = await Comment.create([{
      ticket: ticket._id,
      author: user._id,
      body,
    }], { session });
    await writeActivity(session, ticket._id, user._id, 'comment.added', null, {
      commentId: comment._id,
    });
    return comment;
  });
}

async function listComments(user, id, page, limit) {
  await findAccessibleTicket(id, user);
  const filter = { ticket: id };
  const [items, total] = await Promise.all([
    Comment.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('author', 'name role')
      .exec(),
    Comment.countDocuments(filter),
  ]);
  return { items, pagination: pagination(page, limit, total) };
}

async function listActivity(user, id, page, limit) {
  await findAccessibleTicket(id, user);
  const filter = { ticket: id };
  const [items, total] = await Promise.all([
    Activity.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actor', 'name role')
      .exec(),
    Activity.countDocuments(filter),
  ]);
  return { items, pagination: pagination(page, limit, total) };
}

function pagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

function buildTicketFilter(user, filters) {
  const filter = { ...accessibleTicketFilter(user) };
  for (const key of ['status', 'type', 'priority', 'severity', 'category']) {
    if (filters[key]) filter[key] = filters[key];
  }
  if (filters.q) {
    const escaped = filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, 'i');
    filter.$or = [
      { ticketNumber: expression },
      { title: expression },
      { description: expression },
      { category: expression },
    ];
  }
  return filter;
}

async function listTickets(user, options) {
  const currentUser = await loadActiveUser(user);
  const filter = buildTicketFilter(currentUser, options);
  const direction = options.sortOrder === 'asc' ? 1 : -1;
  const itemQuery = options.sortBy === 'priority'
    ? Ticket.aggregate([
      { $match: filter },
      {
        $addFields: {
          priorityRank: {
            $switch: {
              branches: Object.entries(PRIORITY_RANK).map(([priority, rank]) => ({
                case: { $eq: ['$priority', priority] },
                then: rank,
              })),
              default: 0,
            },
          },
        },
      },
      { $sort: { priorityRank: direction, _id: 1 } },
      { $skip: (options.page - 1) * options.limit },
      { $limit: options.limit },
      { $unset: 'priorityRank' },
    ]).exec().then((documents) => documents.map((document) => Ticket.hydrate(document)))
    : Ticket.find(filter)
      .sort({ [options.sortBy]: direction, _id: direction })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .exec();
  const [items, total] = await Promise.all([itemQuery, Ticket.countDocuments(filter)]);
  return { items, pagination: pagination(options.page, options.limit, total) };
}

async function summarizeUser(id) {
  if (!id) return null;
  const user = await User.findById(id).select('name role').lean();
  if (!user) return null;
  return { id: user._id.toString(), name: user.name, role: user.role };
}

async function ticketUserSummaries(ticket) {
  const [createdByUser, assignedToUser] = await Promise.all([
    summarizeUser(ticket.createdBy),
    summarizeUser(ticket.assignedTo),
  ]);
  return { createdByUser, assignedToUser };
}

async function getTicket(user, id) {
  const ticket = await findAccessibleTicket(id, user);
  return { ticket, ...await ticketUserSummaries(ticket) };
}

module.exports = {
  accessibleTicketFilter,
  loadActiveUser,
  ensureCounter,
  ADMIN_GUARD_COUNTER,
  runTransaction,
  findAccessibleTicket,
  writeActivity,
  ticketSnapshot,
  assertExpectedVersion,
  commitTicketMutation,
  createTicket,
  updateTicket,
  assignTicket,
  changeStatus,
  closeTicket,
  reopenTicket,
  addComment,
  listComments,
  listActivity,
  listTickets,
  ticketUserSummaries,
  getTicket,
  pagination,
  ticketValues,
};
