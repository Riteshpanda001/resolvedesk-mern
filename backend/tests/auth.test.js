const express = require('express');
const request = require('supertest');
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const roles = require('../constants/roles');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const { seedAdmin } = require('../seeds/seedAdmin');

const secret = process.env.JWT_SECRET;
const strongPassword = 'Strong-Password-42!';

async function createUser(overrides = {}) {
  return User.create({
    name: 'Test User',
    email: 'test.user@example.com',
    password: strongPassword,
    department: 'IT',
    ...overrides,
  });
}

async function tokenFor(user, options = {}) {
  return jwt.sign(options.payload || {}, secret, {
    algorithm: options.algorithm || 'HS256',
    subject: user.id,
    expiresIn: options.expiresIn === undefined ? '15m' : options.expiresIn,
  });
}

test('registration creates a normalized employee and never accepts privileged fields', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      name: '  Jane Employee ',
      email: ' JANE.Employee@Example.com ',
      password: strongPassword,
      department: '  Support ',
      role: roles.ADMIN,
      isActive: false,
      passwordHash: 'attacker-controlled',
    })
    .expect(201);

  assert.equal(response.body.data.user.email, 'jane.employee@example.com');
  assert.equal(response.body.data.user.name, 'Jane Employee');
  assert.equal(response.body.data.user.department, 'Support');
  assert.equal(response.body.data.user.role, roles.EMPLOYEE);
  assert.equal(response.body.data.user.isActive, true);
  assert.equal(Object.hasOwn(response.body.data.user, 'password'), false);
  const stored = await User.findOne({ email: 'jane.employee@example.com' }).select('+password');
  assert.notEqual(stored.password, strongPassword);
  assert.equal(await require('bcrypt').compare(strongPassword, stored.password), true);
});

test('registration rejects duplicate emails and weak or overlong UTF-8 passwords', async () => {
  await createUser();
  await request(app).post('/api/auth/register').send({
    name: 'Duplicate',
    email: 'TEST.USER@example.com',
    password: strongPassword,
    department: 'IT',
  }).expect(409);

  const weakResponse = await request(app).post('/api/auth/register').send({
    name: 'Weak Password',
    email: 'weak@example.com',
    password: 'weakpassword123',
    department: 'IT',
  }).expect(400);
  assert.equal(weakResponse.body.error.message, 'Request validation failed.');

  const boundaryResponse = await request(app).post('/api/auth/register').send({
    name: 'Boundary Password',
    email: 'boundary@example.com',
    password: `A1!${'b'.repeat(69)}`,
    department: 'IT',
  }).expect(201);
  assert.equal(boundaryResponse.body.data.user.email, 'boundary@example.com');

  const longResponse = await request(app).post('/api/auth/register').send({
    name: 'Long Password',
    email: 'long@example.com',
    password: `A1!${'é'.repeat(35)}`,
    department: 'IT',
  }).expect(400);
  assert.equal(longResponse.body.error.details[0].message, 'Password must not exceed 72 UTF-8 bytes.');
});

test('login returns a signed token, hides password data, and rejects invalid credentials', async () => {
  const user = await createUser();
  const response = await request(app).post('/api/auth/login').send({
    email: user.email.toUpperCase(),
    password: strongPassword,
  }).expect(200);

  assert.equal(typeof response.body.data.token, 'string');
  assert.equal(response.body.data.user.email, user.email);
  assert.equal(Object.hasOwn(response.body.data.user, 'password'), false);
  const payload = jwt.verify(response.body.data.token, secret, { algorithms: ['HS256'] });
  assert.equal(payload.sub, user.id);
  assert.equal(typeof payload.exp, 'number');

  await request(app).post('/api/auth/login').send({
    email: user.email,
    password: 'Incorrect-Password-42!',
  }).expect(401);
  await request(app).post('/api/auth/login').send({
    email: 'missing@example.com',
    password: strongPassword,
  }).expect(401);
  await request(app).post('/api/auth/login').send({
    email: user.email,
    password: `A1!${'é'.repeat(35)}`,
  }).expect(400);
});

test('GET /me requires a valid unexpired HS256 token and returns the current database profile', async () => {
  const user = await createUser();
  const token = await tokenFor(user);
  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  assert.equal(response.body.data.user.id, user.id);
  assert.equal(response.body.data.user.role, roles.EMPLOYEE);
  assert.equal(Object.hasOwn(response.body.data.user, 'password'), false);

  await request(app).get('/api/auth/me').expect(401);
  await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid').expect(401);
  await request(app).get('/api/auth/me')
    .set('Authorization', `Bearer ${await tokenFor(user, { expiresIn: -1 })}`)
    .expect(401);
  await request(app).get('/api/auth/me')
    .set('Authorization', `Bearer ${await tokenFor(user, { algorithm: 'HS384' })}`)
    .expect(401);
  await request(app).get('/api/auth/me')
    .set('Authorization', `Bearer ${jwt.sign({ sub: user.id }, secret, { algorithm: 'HS256' })}`)
    .expect(401);
  await request(app).get('/api/auth/me')
    .set('Authorization', `Bearer ${jwt.sign({ sub: user.id }, 'different-secret-at-least-32-bytes', {
      algorithm: 'HS256',
      expiresIn: '15m',
    })}`)
    .expect(401);
});

test('authentication rejects inactive accounts and role middleware uses the latest database role', async () => {
  const user = await createUser();
  const token = await tokenFor(user);
  const testApp = express();
  testApp.get('/employee', authenticate, requireRole(roles.EMPLOYEE), (_req, res) => {
    res.sendStatus(204);
  });
  testApp.get('/engineer', authenticate, requireRole(roles.ENGINEER), (_req, res) => {
    res.sendStatus(204);
  });
  testApp.get('/administrator', authenticate, requireRole(roles.ADMIN), (_req, res) => {
    res.sendStatus(204);
  });

  await request(testApp).get('/employee').set('Authorization', `Bearer ${token}`).expect(204);
  await request(testApp).get('/administrator').set('Authorization', `Bearer ${token}`).expect(403);
  await User.updateOne({ _id: user.id }, { role: roles.ENGINEER });
  await request(testApp).get('/engineer').set('Authorization', `Bearer ${token}`).expect(204);
  await request(testApp).get('/employee').set('Authorization', `Bearer ${token}`).expect(403);
  await User.updateOne({ _id: user.id }, { role: roles.ADMIN });
  await request(testApp).get('/administrator').set('Authorization', `Bearer ${token}`).expect(204);
  await User.updateOne({ _id: user.id }, { isActive: false });
  await request(testApp).get('/administrator').set('Authorization', `Bearer ${token}`).expect(401);

  await User.updateOne({ _id: user.id }, { isActive: true });
  await request(app).post('/api/auth/login').send({
    email: user.email,
    password: strongPassword,
  }).expect(200);
  await User.updateOne({ _id: user.id }, { isActive: false });
  await request(app).post('/api/auth/login').send({
    email: user.email,
    password: strongPassword,
  }).expect(401);
});

test('administrator seed is idempotent and refuses privilege escalation', async () => {
  const config = {
    ADMIN_NAME: 'Seed Administrator',
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: strongPassword,
    ADMIN_DEPARTMENT: 'IT',
  };
  const first = await seedAdmin(config);
  const second = await seedAdmin(config);
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(first.user.id, second.user.id);
  assert.equal((await User.find({ role: roles.ADMIN })).length, 1);

  await assert.rejects(seedAdmin({
    ...config,
    ADMIN_EMAIL: 'second.admin@example.com',
  }), /administrator already exists/);

  await createUser({ email: 'ordinary@example.com' });
  await assert.rejects(seedAdmin({
    ...config,
    ADMIN_EMAIL: 'ordinary@example.com',
  }), /non-administrator account/);
});
