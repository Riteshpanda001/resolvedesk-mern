const express = require('express');
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../app');
const errorHandler = require('../middleware/errorHandler');
const AppError = require('../utils/appError');

test('error handling returns the standard envelope for an unknown route', async () => {
  const response = await request(app).get('/api/unknown').expect(404);

  assert.deepEqual(response.body, {
    success: false,
    data: null,
    error: { message: 'Route not found.' },
  });
});

test('error handling returns 400 for malformed JSON', async () => {
  const response = await request(app)
    .post('/api/health')
    .set('Content-Type', 'application/json')
    .send('{ malformed')
    .expect(400);

  assert.deepEqual(response.body, {
    success: false,
    data: null,
    error: { message: 'Malformed JSON request.' },
  });
});

test('error handling uses the centralized error envelope and hides internal errors', async () => {
  const testApp = express();
  testApp.get('/bad-request', (req, res, next) => {
    next(new AppError('Invalid input.', 400, { field: 'name' }));
  });
  testApp.get('/internal-error', (req, res, next) => {
    next(new Error('sensitive internal detail'));
  });
  testApp.use(errorHandler);

  const clientError = await request(testApp).get('/bad-request').expect(400);
  assert.deepEqual(clientError.body, {
    success: false,
    data: null,
    error: { message: 'Invalid input.', details: { field: 'name' } },
  });

  const serverError = await request(testApp).get('/internal-error').expect(500);
  assert.deepEqual(serverError.body, {
    success: false,
    data: null,
    error: { message: 'Internal server error.' },
  });
});
