const request = require('supertest');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const { disconnectDB } = require('../config/db');

test('GET /api/health returns healthy when MongoDB is connected', async () => {
  const response = await request(app).get('/api/health').expect(200);

  assert.deepEqual(response.body, {
    success: true,
    data: { status: 'ok', database: 'connected' },
  });
});

test('GET /api/health returns unavailable when MongoDB is disconnected', async () => {
  await disconnectDB();

  const response = await request(app).get('/api/health').expect(503);

  assert.deepEqual(response.body, {
    success: false,
    data: null,
    error: { message: 'Database unavailable.' },
  });
});
