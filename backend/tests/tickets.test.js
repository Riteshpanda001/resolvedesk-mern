const request = require('supertest');
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const app = require('../app');
const Activity = require('../models/Activity');
const Counter = require('../models/Counter');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const roles = require('../constants/roles');
const env = require('../config/env');

const secret = process.env.JWT_SECRET;
const strongPassword = 'Strong-Password-42!';

async function createUser(email, role = roles.EMPLOYEE, isActive = true) {
  return User.create({
    name: email.split('@')[0],
    email,
    password: strongPassword,
    department: 'IT',
    role,
    isActive,
  });
}

function auth(user) {
  const token = jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: '15m',
  });
  return { Authorization: `Bearer ${token}` };
}

function ticketPayload(overrides = {}) {
  return {
    title: 'Cannot access service',
    description: 'The internal business service is unavailable to me.',
    type: 'it_support',
    category: 'software',
    priority: 'high',
    severity: 'medium',
    ...overrides,
  };
}

async function createTicket(user, overrides = {}) {
  return request(app)
    .post('/api/tickets')
    .set(auth(user))
    .send(ticketPayload(overrides))
    .expect(201);
}

function mutate(user, method, path, response, body) {
  const req = request(app)[method](path).set(auth(user)).set('If-Match', response.headers.etag);
  if (body !== undefined) req.send(body);
  return req;
}

test('ticket creation assigns a unique atomic number and rejects mass assignment', async () => {
  const employee = await createUser('ticket-owner@example.com');
  await request(app).post('/api/tickets').set(auth(employee)).send({
    ...ticketPayload(),
    createdBy: '000000000000000000000000',
    status: 'resolved',
    assignedTo: '000000000000000000000000',
    ticketNumber: 'RD-999999',
  }).expect(400);

  const first = await createTicket(employee);
  assert.equal(first.body.data.ticket.ticketNumber, 'RD-000001');
  assert.equal(first.body.data.ticket.status, 'open');
  assert.equal(first.body.data.ticket.createdBy, employee.id);
  assert.equal(first.headers.etag, '"0"');

  const concurrent = await Promise.all(Array.from({ length: 4 }, () => createTicket(employee)));
  const numbers = [first, ...concurrent].map((response) => response.body.data.ticket.ticketNumber);
  assert.equal(new Set(numbers).size, 5);
  assert.deepEqual(numbers.sort(), [
    'RD-000001', 'RD-000002', 'RD-000003', 'RD-000004', 'RD-000005',
  ]);
  assert.equal(await Ticket.countDocuments(), 5);
  assert.equal(await Activity.countDocuments({ action: 'ticket.created' }), 5);
  assert.equal(await bcrypt.compare(strongPassword, (await User.findOne({ email: employee.email }).select('+password')).password), true);
});

test('ticket reads and lists are database-scoped by employee, assigned engineer, and administrator', async () => {
  const owner = await createUser('read-owner@example.com');
  const other = await createUser('read-other@example.com');
  const engineer = await createUser('read-engineer@example.com', roles.ENGINEER);
  const admin = await createUser('read-admin@example.com', roles.ADMIN);
  const own = await createTicket(owner);
  const otherTicket = await createTicket(other);

  const ownerList = await request(app).get('/api/tickets').set(auth(owner)).expect(200);
  assert.equal(ownerList.body.data.tickets.length, 1);
  assert.equal(ownerList.body.data.tickets[0].id, own.body.data.ticket.id);
  await request(app).get(`/api/tickets/${otherTicket.body.data.ticket.id}`).set(auth(owner)).expect(404);
  await request(app).patch(`/api/tickets/${otherTicket.body.data.ticket.id}`)
    .set(auth(owner)).set('If-Match', otherTicket.headers.etag)
    .send({ title: 'Unauthorized change attempt' }).expect(404);
  await request(app).get('/api/tickets').set(auth(engineer)).expect(200)
    .then((response) => assert.equal(response.body.data.tickets.length, 0));
  await request(app).patch(`/api/tickets/${own.body.data.ticket.id}`)
    .set(auth(engineer)).set('If-Match', own.headers.etag)
    .send({ title: 'Unassigned engineer edit' }).expect(404);

  const edited = await mutate(owner, 'patch', `/api/tickets/${own.body.data.ticket.id}`, own, {
    title: 'Updated title by owner',
  }).expect(200);
  assert.equal(edited.body.data.ticket.title, 'Updated title by owner');
  const updateActivity = await request(app).get(`/api/tickets/${own.body.data.ticket.id}/activity`)
    .set(auth(owner)).expect(200);
  assert.equal(updateActivity.body.data.activities[0].before.title, own.body.data.ticket.title);
  assert.equal(updateActivity.body.data.activities[0].after.title, edited.body.data.ticket.title);

  await request(app).post(`/api/tickets/${own.body.data.ticket.id}/assign`)
    .set(auth(admin))
    .set('If-Match', edited.headers.etag)
    .send({ engineerId: engineer.id })
    .expect(200);
  const engineerList = await request(app).get('/api/tickets').set(auth(engineer)).expect(200);
  assert.equal(engineerList.body.data.tickets.length, 1);
  await request(app).get(`/api/tickets/${otherTicket.body.data.ticket.id}`).set(auth(engineer)).expect(404);
  const adminList = await request(app).get('/api/tickets').set(auth(admin)).expect(200);
  assert.equal(adminList.body.data.tickets.length, 2);
  await request(app).get('/api/tickets').expect(401);
});

test('authorized ticket details include safe owner and assignee summaries only', async () => {
  const owner = await createUser('summary-owner@example.com');
  const otherOwner = await createUser('summary-other@example.com');
  const engineer = await createUser('summary-engineer@example.com', roles.ENGINEER);
  const admin = await createUser('summary-admin@example.com', roles.ADMIN);
  const ticket = await createTicket(owner);
  const id = ticket.body.data.ticket.id;
  const assigned = await mutate(admin, 'post', `/api/tickets/${id}/assign`, ticket, {
    engineerId: engineer.id,
  }).expect(200);
  assert.deepEqual(assigned.body.data.ticket.assignedToUser, {
    id: engineer.id,
    name: engineer.name,
    role: roles.ENGINEER,
  });

  const detail = await request(app).get(`/api/tickets/${id}`).set(auth(owner)).expect(200);
  assert.deepEqual(detail.body.data.ticket.createdByUser, {
    id: owner.id,
    name: owner.name,
    role: roles.EMPLOYEE,
  });
  assert.deepEqual(detail.body.data.ticket.assignedToUser, {
    id: engineer.id,
    name: engineer.name,
    role: roles.ENGINEER,
  });
  assert.deepEqual(Object.keys(detail.body.data.ticket.createdByUser).sort(), ['id', 'name', 'role']);
  assert.deepEqual(Object.keys(detail.body.data.ticket.assignedToUser).sort(), ['id', 'name', 'role']);
  assert.equal(detail.body.data.ticket.createdBy, owner.id);
  assert.equal(detail.body.data.ticket.assignedTo, engineer.id);

  await request(app).get(`/api/tickets/${id}`).set(auth(engineer)).expect(200);
  await request(app).get(`/api/tickets/${id}`).set(auth(admin)).expect(200);
  await request(app).get(`/api/tickets/${id}`).set(auth(otherOwner)).expect(404);
  assert.equal(assigned.body.data.ticket.assignedTo, engineer.id);
});

test('administrators assign and reassign only to active engineers', async () => {
  const owner = await createUser('assign-owner@example.com');
  const engineer = await createUser('assign-engineer@example.com', roles.ENGINEER);
  const secondEngineer = await createUser('assign-engineer2@example.com', roles.ENGINEER);
  const inactive = await createUser('assign-inactive@example.com', roles.ENGINEER, false);
  const admin = await createUser('assign-admin@example.com', roles.ADMIN);
  const ticket = await createTicket(owner);
  const id = ticket.body.data.ticket.id;

  await request(app).post(`/api/tickets/${id}/assign`).set(auth(owner))
    .set('If-Match', ticket.headers.etag).send({ engineerId: engineer.id }).expect(403);
  await request(app).post(`/api/tickets/${id}/assign`).set(auth(engineer))
    .set('If-Match', ticket.headers.etag).send({ engineerId: secondEngineer.id }).expect(403);
  const assigned = await mutate(admin, 'post', `/api/tickets/${id}/assign`, ticket, {
    engineerId: engineer.id,
  }).expect(200);
  assert.equal(assigned.body.data.ticket.status, 'assigned');
  assert.equal(assigned.body.data.ticket.assignedTo, engineer.id);
  const reassigned = await mutate(admin, 'post', `/api/tickets/${id}/assign`, assigned, {
    engineerId: secondEngineer.id,
  }).expect(200);
  assert.equal(reassigned.body.data.ticket.assignedTo, secondEngineer.id);
  await mutate(admin, 'post', `/api/tickets/${id}/assign`, reassigned, {
    engineerId: inactive.id,
  }).expect(400);
  await request(app).post(`/api/tickets/${id}/assign`).set(auth(admin))
    .set('If-Match', reassigned.headers.etag).send({ engineerId: 'not-an-id' }).expect(400);

  const activities = await Activity.find({ ticket: id }).sort({ createdAt: 1 });
  assert.deepEqual(activities.map((item) => item.action), [
    'ticket.created', 'ticket.assigned', 'ticket.reassigned',
  ]);
});

test('ticket transitions enforce workflow, resolution notes, close, and history-preserving reopen', async () => {
  const owner = await createUser('lifecycle-owner@example.com');
  const otherOwner = await createUser('lifecycle-other@example.com');
  const engineer = await createUser('lifecycle-engineer@example.com', roles.ENGINEER);
  const admin = await createUser('lifecycle-admin@example.com', roles.ADMIN);
  const created = await createTicket(owner);
  const id = created.body.data.ticket.id;

  await mutate(admin, 'patch', `/api/tickets/${id}/status`, created, { status: 'resolved', resolutionNotes: 'Done' })
    .expect(409);
  await mutate(admin, 'patch', `/api/tickets/${id}/status`, created, { status: 'closed' })
    .expect(409);
  const assigned = await mutate(admin, 'post', `/api/tickets/${id}/assign`, created, {
    engineerId: engineer.id,
  }).expect(200);
  const started = await mutate(engineer, 'patch', `/api/tickets/${id}/status`, assigned, {
    status: 'in_progress',
  }).expect(200);
  await mutate(engineer, 'patch', `/api/tickets/${id}/status`, started, {
    status: 'resolved',
  }).expect(400);
  const resolved = await mutate(engineer, 'patch', `/api/tickets/${id}/status`, started, {
    status: 'resolved',
    resolutionNotes: 'Service restored and verified.',
  }).expect(200);
  assert.equal(resolved.body.data.ticket.status, 'resolved');
  assert.ok(resolved.body.data.ticket.resolvedAt);
  await mutate(otherOwner, 'post', `/api/tickets/${id}/close`, resolved).expect(404);
  const closed = await mutate(owner, 'post', `/api/tickets/${id}/close`, resolved).expect(200);
  assert.equal(closed.body.data.ticket.status, 'closed');
  assert.ok(closed.body.data.ticket.closedAt);
  const reopened = await mutate(owner, 'post', `/api/tickets/${id}/reopen`, closed).expect(200);
  assert.equal(reopened.body.data.ticket.status, 'open');
  assert.equal(reopened.body.data.ticket.assignedTo, null);
  assert.equal(reopened.body.data.ticket.resolutionNotes, null);
  assert.equal(reopened.body.data.ticket.resolvedAt, null);
  assert.equal(reopened.body.data.ticket.closedAt, null);

  const activityResponse = await request(app).get(`/api/tickets/${id}/activity`).set(auth(owner)).expect(200);
  assert.deepEqual(
    activityResponse.body.data.activities.map((item) => item.action).reverse(),
    ['ticket.created', 'ticket.assigned', 'ticket.status_changed', 'ticket.status_changed', 'ticket.closed', 'ticket.reopened'],
  );
  assert.equal(await Activity.countDocuments({ ticket: id }), 6);
});

test('comments enforce ticket visibility and write matching activity records', async () => {
  const owner = await createUser('comment-owner@example.com');
  const other = await createUser('comment-other@example.com');
  const engineer = await createUser('comment-engineer@example.com', roles.ENGINEER);
  const admin = await createUser('comment-admin@example.com', roles.ADMIN);
  const ticket = await createTicket(owner);
  const id = ticket.body.data.ticket.id;

  await request(app).post(`/api/tickets/${id}/comments`).set(auth(other))
    .send({ body: 'Should not be visible.' }).expect(404);
  await request(app).post(`/api/tickets/${id}/comments`).set(auth(engineer))
    .send({ body: 'Not assigned yet.' }).expect(404);
  await request(app).post(`/api/tickets/${id}/comments`).set(auth(owner))
    .send({ body: 'Please investigate.' }).expect(201);
  const assigned = await mutate(admin, 'post', `/api/tickets/${id}/assign`, ticket, {
    engineerId: engineer.id,
  }).expect(200);
  await request(app).post(`/api/tickets/${id}/comments`).set(auth(engineer))
    .send({ body: 'I am investigating.' }).expect(201);
  await request(app).post(`/api/tickets/${id}/comments`).set(auth(admin))
    .send({ body: 'Administrator review complete.' }).expect(201);
  const comments = await request(app).get(`/api/tickets/${id}/comments`)
    .set(auth(engineer)).query({ page: '1', limit: '1' }).expect(200);
  assert.equal(comments.body.data.comments.length, 1);
  assert.equal(comments.body.data.pagination.total, 3);
  assert.equal(comments.body.data.comments[0].author.name, 'comment-owner');
  const laterComment = await request(app).get(`/api/tickets/${id}/comments`)
    .set(auth(engineer)).query({ page: '2', limit: '1' }).expect(200);
  assert.equal(laterComment.body.data.comments[0].author.name, 'comment-engineer');
  const adminComment = await request(app).get(`/api/tickets/${id}/comments`)
    .set(auth(admin)).query({ page: '3', limit: '1' }).expect(200);
  assert.equal(adminComment.body.data.comments[0].author.name, 'comment-admin');
  const activities = await Activity.find({ ticket: id, action: 'comment.added' });
  assert.equal(activities.length, 3);
  assert.equal(assigned.body.data.ticket.status, 'assigned');
});

test('ticket pagination, validated filters, sorting, and escaped search are applied', async () => {
  const owner = await createUser('filter-owner@example.com');
  await createTicket(owner, { title: 'Network outage issue', category: 'network', priority: 'critical' });
  await createTicket(owner, { title: 'Software service issue', category: 'software', priority: 'low' });
  await createTicket(owner, { title: 'Cloud access problem', category: 'account_access', type: 'cloud_incident' });

  const filtered = await request(app).get('/api/tickets')
    .set(auth(owner))
    .query({ page: '1', limit: '1', category: 'network', sortBy: 'priority', sortOrder: 'asc' })
    .expect(200);
  assert.equal(filtered.body.data.tickets.length, 1);
  assert.equal(filtered.body.data.tickets[0].category, 'network');
  assert.equal(filtered.body.data.pagination.total, 1);

  const escaped = await request(app).get('/api/tickets').set(auth(owner)).query({ q: '.*' }).expect(200);
  assert.equal(escaped.body.data.tickets.length, 0);
  await request(app).get('/api/tickets').set(auth(owner)).query({ limit: '1000' }).expect(400);
  await request(app).get('/api/tickets').set(auth(owner)).query({ 'status[$ne]': 'closed' }).expect(400);
});

test('priority sorting uses urgency order before pagination and preserves role and filter scope', async () => {
  const owner = await createUser('priority-owner@example.com');
  const otherOwner = await createUser('priority-other@example.com');
  const low = await createTicket(owner, { title: 'Low priority issue', priority: 'low' });
  const high = await createTicket(owner, { title: 'High priority issue', priority: 'high' });
  const criticalOne = await createTicket(owner, { title: 'Critical priority one', priority: 'critical' });
  const medium = await createTicket(owner, { title: 'Medium priority issue', priority: 'medium' });
  const criticalTwo = await createTicket(owner, { title: 'Critical priority two', priority: 'critical' });
  await createTicket(owner, { title: 'Hardware critical excluded', priority: 'critical', category: 'hardware' });
  await createTicket(otherOwner, { title: 'Other owner critical', priority: 'critical' });

  async function listPage(page) {
    return request(app).get('/api/tickets')
      .set(auth(owner))
      .query({ page, limit: 2, category: 'software', sortBy: 'priority', sortOrder: 'desc' })
      .expect(200);
  }

  const firstPage = await listPage(1);
  const secondPage = await listPage(2);
  const thirdPage = await listPage(3);

  assert.deepEqual(firstPage.body.data.tickets.map((ticket) => ticket.priority), ['critical', 'critical']);
  assert.deepEqual(
    firstPage.body.data.tickets.map((ticket) => ticket.id),
    [criticalOne.body.data.ticket.id, criticalTwo.body.data.ticket.id].sort(),
  );
  assert.deepEqual(secondPage.body.data.tickets.map((ticket) => ticket.priority), ['high', 'medium']);
  assert.deepEqual(thirdPage.body.data.tickets.map((ticket) => ticket.priority), ['low']);
  assert.equal(firstPage.body.data.pagination.total, 5);
  assert.equal(low.body.data.ticket.priority, 'low');
  assert.equal(high.body.data.ticket.priority, 'high');
  assert.equal(medium.body.data.ticket.priority, 'medium');

  const ascending = await request(app).get('/api/tickets')
    .set(auth(owner))
    .query({ page: '1', limit: '10', category: 'software', sortBy: 'priority', sortOrder: 'asc' })
    .expect(200);
  assert.deepEqual(
    ascending.body.data.tickets.map((ticket) => ticket.priority),
    ['low', 'medium', 'high', 'critical', 'critical'],
  );
});

test('ticket category can be selected at creation but cannot be changed afterward', async () => {
  const owner = await createUser('category-owner@example.com');
  const created = await createTicket(owner, { category: 'network' });
  assert.equal(created.body.data.ticket.category, 'network');

  await mutate(owner, 'patch', `/api/tickets/${created.body.data.ticket.id}`, created, {
    category: 'software',
  }).expect(400);
  const unchanged = await request(app).get(`/api/tickets/${created.body.data.ticket.id}`)
    .set(auth(owner)).expect(200);
  assert.equal(unchanged.body.data.ticket.category, 'network');
  assert.equal(unchanged.body.data.ticket.version, 0);
});

test('CORS accepts If-Match preflight, exposes ETag, and preserves the configured origin', async () => {
  const owner = await createUser('cors-owner@example.com');
  const ticket = await createTicket(owner);
  const id = ticket.body.data.ticket.id;

  const preflight = await request(app)
    .options(`/api/tickets/${id}`)
    .set('Origin', env.corsOrigin)
    .set('Access-Control-Request-Method', 'PATCH')
    .set('Access-Control-Request-Headers', 'authorization,content-type,if-match')
    .expect(204);
  assert.equal(preflight.headers['access-control-allow-origin'], env.corsOrigin);
  assert.ok(preflight.headers['access-control-allow-headers'].toLowerCase().includes('if-match'));

  const readable = await request(app).get(`/api/tickets/${id}`)
    .set('Origin', env.corsOrigin)
    .set(auth(owner))
    .expect(200);
  assert.equal(readable.headers.etag, ticket.headers.etag);
  assert.ok(readable.headers['access-control-expose-headers'].toLowerCase().includes('etag'));

  const blockedOrigin = await request(app).get(`/api/tickets/${id}`)
    .set('Origin', 'https://unapproved.example')
    .set(auth(owner))
    .expect(200);
  assert.equal(blockedOrigin.headers['access-control-allow-origin'], env.corsOrigin);
  assert.notEqual(blockedOrigin.headers['access-control-allow-origin'], 'https://unapproved.example');
});

test('stale ticket versions return 409 and transaction failure leaves no ticket or activity', async () => {
  const owner = await createUser('concurrency-owner@example.com');
  const created = await createTicket(owner);
  const id = created.body.data.ticket.id;

  const concurrentUpdates = await Promise.all([
    mutate(owner, 'patch', `/api/tickets/${id}`, created, { title: 'Concurrent title alpha' }),
    mutate(owner, 'patch', `/api/tickets/${id}`, created, { title: 'Concurrent title bravo' }),
  ]);
  assert.deepEqual(concurrentUpdates.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await Ticket.findById(id)).__v, 1);

  const originalActivityCreate = Activity.create;
  Activity.create = async () => {
    throw new Error('simulated activity persistence failure');
  };
  try {
    await request(app).post('/api/tickets').set(auth(owner)).send(ticketPayload()).expect(500);
  } finally {
    Activity.create = originalActivityCreate;
  }

  assert.equal(await Ticket.countDocuments(), 1);
  assert.equal(await Activity.countDocuments(), 2);
  assert.equal((await Counter.findById('ticket-number')).sequence, 1);
});

test('invalid ticket ids and missing If-Match versions are rejected explicitly', async () => {
  const owner = await createUser('invalid-ticket@example.com');
  await request(app).get('/api/tickets/not-an-id').set(auth(owner)).expect(400);
  const ticket = await createTicket(owner);
  await request(app).patch(`/api/tickets/${ticket.body.data.ticket.id}`)
    .set(auth(owner)).send({ title: 'Updated valid title' }).expect(428);
});
