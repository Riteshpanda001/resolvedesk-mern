const request = require('supertest');
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const envPath = require.resolve('../config/env');
const appPath = require.resolve('../app');

function loadConfiguration(value, rateLimitMax = 100) {
  if (value === undefined) delete process.env.TRUST_PROXY_HOPS;
  else process.env.TRUST_PROXY_HOPS = value;
  process.env.AUTH_RATE_LIMIT_MAX = String(rateLimitMax);

  delete require.cache[envPath];
  delete require.cache[appPath];

  const env = require(envPath);
  const app = require(appPath);
  const probe = express();
  probe.set('trust proxy', app.get('trust proxy'));
  probe.get('/ip', (req, res) => res.json({ ip: req.ip }));
  return { env, app, probe };
}

test('proxy trust defaults off and ignores untrusted forwarded client addresses', async () => {
  const previousTrustProxy = process.env.TRUST_PROXY_HOPS;
  const previousRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;
  const previousEnvModule = require.cache[envPath];
  const previousAppModule = require.cache[appPath];

  try {
    const { env, app, probe } = loadConfiguration(undefined, 1);
    assert.equal(env.trustProxy, false);
    assert.equal(app.get('trust proxy'), false);

    const response = await request(probe)
      .get('/ip')
      .set('X-Forwarded-For', '203.0.113.20')
      .expect(200);
    assert.notEqual(response.body.ip, '203.0.113.20');

    await request(app).post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.20')
      .send({})
      .expect(400);
    await request(app).post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send({})
      .expect(429);
  } finally {
    if (previousTrustProxy === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = previousTrustProxy;
    if (previousRateLimitMax === undefined) delete process.env.AUTH_RATE_LIMIT_MAX;
    else process.env.AUTH_RATE_LIMIT_MAX = previousRateLimitMax;
    if (previousEnvModule) require.cache[envPath] = previousEnvModule;
    else delete require.cache[envPath];
    if (previousAppModule) require.cache[appPath] = previousAppModule;
    else delete require.cache[appPath];
  }
});

test('one explicitly trusted proxy hop uses the forwarded client address', async () => {
  const previousTrustProxy = process.env.TRUST_PROXY_HOPS;
  const previousRateLimitMax = process.env.AUTH_RATE_LIMIT_MAX;
  const previousEnvModule = require.cache[envPath];
  const previousAppModule = require.cache[appPath];

  try {
    const { env, app, probe } = loadConfiguration('1', 1);
    assert.equal(env.trustProxy, 1);
    assert.equal(app.get('trust proxy'), 1);

    const response = await request(probe)
      .get('/ip')
      .set('X-Forwarded-For', '203.0.113.20')
      .expect(200);
    assert.equal(response.body.ip, '203.0.113.20');

    await request(app).post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.20')
      .send({})
      .expect(400);
    await request(app).post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send({})
      .expect(400);
    await request(app).post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send({})
      .expect(429);
  } finally {
    if (previousTrustProxy === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = previousTrustProxy;
    if (previousRateLimitMax === undefined) delete process.env.AUTH_RATE_LIMIT_MAX;
    else process.env.AUTH_RATE_LIMIT_MAX = previousRateLimitMax;
    if (previousEnvModule) require.cache[envPath] = previousEnvModule;
    else delete require.cache[envPath];
    if (previousAppModule) require.cache[appPath] = previousAppModule;
    else delete require.cache[appPath];
  }
});

test('proxy trust configuration rejects unvalidated Express trust settings', () => {
  const previousTrustProxy = process.env.TRUST_PROXY_HOPS;
  const previousEnvModule = require.cache[envPath];

  try {
    process.env.TRUST_PROXY_HOPS = 'true';
    delete require.cache[envPath];
    assert.throws(() => require(envPath), /TRUST_PROXY_HOPS must be 0 \(disabled\) or a hop count from 1 to 5/);
  } finally {
    if (previousTrustProxy === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = previousTrustProxy;
    if (previousEnvModule) require.cache[envPath] = previousEnvModule;
    else delete require.cache[envPath];
  }
});
