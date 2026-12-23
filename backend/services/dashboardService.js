const Activity = require('../models/Activity');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const roles = require('../constants/roles');
const ticketValues = require('../constants/tickets');
const AppError = require('../utils/appError');
const { accessibleTicketFilter, loadActiveUser } = require('./ticketService');

function distributions(rows, key, values) {
  const result = Object.fromEntries(values.map((value) => [value, 0]));
  for (const row of rows) result[row._id] = row.count;
  return result;
}

async function recentActivity(user, limit = 10) {
  const ticketFilter = accessibleTicketFilter(user);
  const scopedMatch = Object.fromEntries(
    Object.entries(ticketFilter).map(([key, value]) => [`ticketDoc.${key}`, value]),
  );

  return Activity.aggregate([
    {
      $lookup: {
        from: Ticket.collection.name,
        localField: 'ticket',
        foreignField: '_id',
        as: 'ticketDoc',
      },
    },
    { $unwind: '$ticketDoc' },
    { $match: scopedMatch },
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: 'actor',
        foreignField: '_id',
        as: 'actorDoc',
      },
    },
    { $unwind: { path: '$actorDoc', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        id: { $toString: '$_id' },
        action: 1,
        before: 1,
        after: 1,
        createdAt: 1,
        ticket: {
          id: { $toString: '$ticketDoc._id' },
          ticketNumber: '$ticketDoc.ticketNumber',
          title: '$ticketDoc.title',
        },
        actor: {
          id: { $toString: '$actorDoc._id' },
          name: '$actorDoc.name',
          role: '$actorDoc.role',
        },
      },
    },
  ]);
}

async function getDashboardStats(user) {
  const currentUser = await loadActiveUser(user);
  if (![roles.EMPLOYEE, roles.ENGINEER, roles.ADMIN].includes(currentUser.role)) {
    throw new AppError('User role is not authorized.', 403);
  }

  const ticketFilter = accessibleTicketFilter(currentUser);
  const [facets, activity, adminMetrics] = await Promise.all([
    Ticket.aggregate([
      { $match: ticketFilter },
      {
        $facet: {
          statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          priorities: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          severities: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          categories: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          pending: [{ $match: { status: 'assigned' } }, { $count: 'count' }],
          critical: [{ $match: { priority: 'critical' } }, { $count: 'count' }],
          cloudIncidents: [
            { $match: { type: 'cloud_incident' } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ],
          resolutionTimes: [
            { $match: { resolvedAt: { $ne: null } } },
            {
              $group: {
                _id: null,
                averageMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } },
              },
            },
          ],
        },
      },
    ]),
    recentActivity(currentUser),
    currentUser.role === roles.ADMIN
      ? Promise.all([
        User.countDocuments(),
        User.find({ role: roles.ENGINEER, isActive: true }).select('name').lean(),
        Ticket.aggregate([
          { $match: { assignedTo: { $ne: null } } },
          {
            $group: {
              _id: '$assignedTo',
              assignedTickets: { $sum: 1 },
              inProgressTickets: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
              resolvedTickets: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0] } },
            },
          },
        ]),
      ]).then(([totalUsers, engineers, workload]) => ({
        totalUsers,
        engineerWorkload: engineers.map((engineer) => {
          const assignment = workload.find((item) => String(item._id) === String(engineer._id));
          return {
            engineer: { id: String(engineer._id), name: engineer.name },
            assignedTickets: assignment ? assignment.assignedTickets : 0,
            inProgressTickets: assignment ? assignment.inProgressTickets : 0,
            resolvedTickets: assignment ? assignment.resolvedTickets : 0,
          };
        }),
      }))
      : Promise.resolve(null),
  ]);

  const result = facets[0] || {
    statuses: [],
    priorities: [],
    severities: [],
    categories: [],
    pending: [],
    critical: [],
    cloudIncidents: [],
    resolutionTimes: [],
  };
  const statusCounts = distributions(result.statuses, '_id', ticketValues.STATUSES);
  const response = {
    totalTickets: Object.values(statusCounts).reduce((total, count) => total + count, 0),
    openTickets: statusCounts.open,
    assignedTickets: statusCounts.assigned,
    inProgressTickets: statusCounts.in_progress,
    resolvedTickets: statusCounts.resolved,
    closedTickets: statusCounts.closed,
    statusDistribution: statusCounts,
    priorityDistribution: distributions(result.priorities, '_id', ticketValues.PRIORITIES),
    severityDistribution: distributions(result.severities, '_id', ticketValues.SEVERITIES),
    categoryDistribution: distributions(result.categories, '_id', ticketValues.CATEGORIES),
    recentActivity: activity,
  };

  if (currentUser.role === roles.ENGINEER) {
    response.pendingTickets = result.pending[0] ? result.pending[0].count : 0;
    response.criticalIncidents = result.critical[0] ? result.critical[0].count : 0;
  }
  if (currentUser.role === roles.ADMIN) {
    const cloudStatusCounts = distributions(result.cloudIncidents, '_id', ticketValues.STATUSES);
    response.totalUsers = adminMetrics.totalUsers;
    response.cloudIncidentStats = {
      total: Object.values(cloudStatusCounts).reduce((total, count) => total + count, 0),
      statusDistribution: cloudStatusCounts,
    };
    response.averageResolutionTimeMs = result.resolutionTimes[0]
      ? result.resolutionTimes[0].averageMs
      : null;
    response.engineerWorkload = adminMetrics.engineerWorkload;
  }
  return response;
}

module.exports = { getDashboardStats };
