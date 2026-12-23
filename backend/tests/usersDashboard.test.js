const request = require('supertest');
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../app');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const roles = require('../constants/roles');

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

function ticketPayload(title, category = 'software', priority = 'medium', type = 'it_support') {
  return {
    title,
    description: 'This ticket has a sufficiently detailed description.',
    type,
    category,
    priority,
  };
}

async function createTicket(user, title, category, priority, type) {
  return request(app).post('/api/tickets').set(auth(user))
    .send(ticketPayload(title, category, priority, type)).expect(201);
}

test('administrator user APIs create engineer accounts, filter users, and reject privilege injection', async () => {
  const admin = await createUser('users-admin@example.com', roles.ADMIN);
  const employee = await createUser('users-employee@example.com');

  const created = await request(app).post('/api/users').set(auth(admin)).send({
    name: 'New Engineer',
    email: 'NEW.Engineer@example.com',
    password: strongPassword,
    department: 'Operations',
    role: roles.ENGINEER,
    isActive: false,
    passwordHash: 'should-never-be-stored',
  }).expect(400);
  assert.equal(created.body.success, false);

  const engineerResponse = await request(app).post('/api/users').set(auth(admin)).send({
    name: 'New Engineer',
    email: 'NEW.Engineer@example.com',
    password: strongPassword,
    department: 'Operations',
    role: roles.ENGINEER,
  }).expect(201);
  const engineer = engineerResponse.body.data.user;
  assert.equal(engineer.email, 'new.engineer@example.com');
  assert.equal(engineer.isActive, true);
  assert.equal(engineer.role, roles.ENGINEER);
  assert.equal(Object.hasOwn(engineer, 'password'), false);
  assert.equal(await User.countDocuments({ email: engineer.email }), 1);

  await request(app).get('/api/users').set(auth(employee)).expect(403);
  const filtered = await request(app).get('/api/users').set(auth(admin))
    .query({ role: roles.ENGINEER, isActive: 'true', limit: '1' }).expect(200);
  assert.equal(filtered.body.data.users.length, 1);
  assert.equal(filtered.body.data.pagination.total, 1);
  await request(app).patch(`/api/users/${engineer.id}`).set(auth(admin))
    .send({ role: roles.ADMIN, isActive: false, password: 'not-allowed' }).expect(400);

  const deactivated = await request(app).patch(`/api/users/${engineer.id}`).set(auth(admin))
    .send({ isActive: false }).expect(200);
  assert.equal(deactivated.body.data.user.isActive, false);
  await request(app).get(`/api/users/${engineer.id}`).set(auth(admin)).expect(200);
  await request(app).get('/api/users').set(auth(admin)).query({ role: { $ne: roles.ADMIN } }).expect(400);
});

test('administrator APIs protect the last active administrator, including concurrent changes', async () => {
  const admin = await createUser('last-admin@example.com', roles.ADMIN);
  await request(app).patch(`/api/users/${admin.id}`).set(auth(admin))
    .send({ isActive: false }).expect(409);
  await request(app).patch(`/api/users/${admin.id}`).set(auth(admin))
    .send({ role: roles.ENGINEER }).expect(409);

  const secondResponse = await request(app).post('/api/users').set(auth(admin)).send({
    name: 'Second Administrator',
    email: 'second-admin@example.com',
    password: strongPassword,
    department: 'IT',
    role: roles.ADMIN,
  }).expect(201);
  const secondAdmin = secondResponse.body.data.user;

  const results = await Promise.all([
    request(app).patch(`/api/users/${admin.id}`).set(auth(admin)).send({ isActive: false }),
    request(app).patch(`/api/users/${secondAdmin.id}`).set(auth(admin)).send({ role: roles.ENGINEER }),
  ]);
  const statuses = results.map((result) => result.status);
  assert.equal(statuses.filter((status) => status === 200).length, 1);
  assert.ok(statuses.every((status) => status === 200 || status === 403 || status === 409));
  assert.equal(await User.countDocuments({ role: roles.ADMIN, isActive: true }), 1);
});

test('dashboard statistics and recent activity are scoped to employee, engineer, and admin tickets', async () => {
  const employee = await createUser('dashboard-employee@example.com');
  const otherEmployee = await createUser('dashboard-other@example.com');
  const engineer = await createUser('dashboard-engineer@example.com', roles.ENGINEER);
  const otherEngineer = await createUser('dashboard-other-engineer@example.com', roles.ENGINEER);
  const admin = await createUser('dashboard-admin@example.com', roles.ADMIN);
  const mine = await createTicket(employee, 'Employee network access issue', 'network', 'high');
  const mine2 = await createTicket(employee, 'Employee software issue', 'software', 'low');
  const other = await createTicket(
    otherEmployee,
    'Other cloud incident',
    'cloud_infrastructure',
    'critical',
    'cloud_incident',
  );
  const pending = await createTicket(
    employee,
    'Critical production infrastructure incident',
    'cloud_infrastructure',
    'critical',
    'cloud_incident',
  );

  const firstAssignment = await request(app).post(`/api/tickets/${mine.body.data.ticket.id}/assign`)
    .set(auth(admin)).set('If-Match', mine.headers.etag).send({ engineerId: engineer.id }).expect(200);
  await request(app).patch(`/api/tickets/${mine.body.data.ticket.id}/status`)
    .set(auth(engineer)).set('If-Match', firstAssignment.headers.etag)
    .send({ status: 'in_progress' }).expect(200);
  await request(app).post(`/api/tickets/${other.body.data.ticket.id}/assign`)
    .set(auth(admin)).set('If-Match', other.headers.etag).send({ engineerId: otherEngineer.id }).expect(200);
  await request(app).post(`/api/tickets/${pending.body.data.ticket.id}/assign`)
    .set(auth(admin)).set('If-Match', pending.headers.etag).send({ engineerId: engineer.id }).expect(200);
  await request(app).post(`/api/tickets/${mine2.body.data.ticket.id}/comments`)
    .set(auth(employee)).send({ body: 'Please review the software issue.' }).expect(201);

  const employeeStats = (await request(app).get('/api/dashboard/stats').set(auth(employee)).expect(200))
    .body.data.stats;
  const engineerStats = (await request(app).get('/api/dashboard/stats').set(auth(engineer)).expect(200))
    .body.data.stats;
  const adminStats = (await request(app).get('/api/dashboard/stats').set(auth(admin)).expect(200))
    .body.data.stats;

  assert.equal(employeeStats.totalTickets, 3);
  assert.equal(employeeStats.openTickets, 1);
  assert.equal(employeeStats.assignedTickets, 1);
  assert.equal(employeeStats.inProgressTickets, 1);
  assert.equal(employeeStats.categoryDistribution.network, 1);
  assert.ok(employeeStats.recentActivity.every((event) => [
    mine.body.data.ticket.ticketNumber,
    mine2.body.data.ticket.ticketNumber,
    pending.body.data.ticket.ticketNumber,
  ]
    .includes(event.ticket.ticketNumber)));

  assert.equal(engineerStats.totalTickets, 2);
  assert.equal(engineerStats.inProgressTickets, 1);
  assert.equal(engineerStats.pendingTickets, 1);
  assert.equal(engineerStats.criticalIncidents, 1);
  assert.ok(engineerStats.recentActivity.every((event) => [
    mine.body.data.ticket.ticketNumber,
    pending.body.data.ticket.ticketNumber,
  ].includes(event.ticket.ticketNumber)));

  assert.equal(adminStats.totalTickets, 4);
  assert.equal(adminStats.totalUsers, 5);
  assert.equal(adminStats.assignedTickets, 2);
  assert.equal(adminStats.priorityDistribution.critical, 2);
  assert.equal(adminStats.severityDistribution.medium, 4);
  assert.equal(adminStats.categoryDistribution.cloud_infrastructure, 2);
  assert.equal(adminStats.cloudIncidentStats.total, 2);
  assert.equal(adminStats.engineerWorkload.find((item) => item.engineer.id === engineer.id).assignedTickets, 2);
  assert.equal(adminStats.recentActivity.length, 9);
  assert.equal(await Ticket.countDocuments(), 4);
});

test('administrator APIs validate ObjectIds, booleans, and user-management permissions', async () => {
  const admin = await createUser('validation-admin@example.com', roles.ADMIN);
  await request(app).get('/api/users/not-an-id').set(auth(admin)).expect(400);
  await request(app).patch('/api/users/not-an-id').set(auth(admin))
    .send({ isActive: 'false' }).expect(400);
  await request(app).get('/api/users').set(auth(admin)).query({ extra: 'filter' }).expect(400);
});
