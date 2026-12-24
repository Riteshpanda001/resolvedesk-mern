const mongoose = require('mongoose');
const test = require('node:test');
const assert = require('node:assert/strict');

const envPath = require.resolve('../config/env');
const seedAdminPath = require.resolve('../seeds/seedAdmin');

test('administrator seeding reads configuration mapped from process.env', async () => {
  assert.equal(mongoose.connection.name, 'resolvedesk_test');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(mongoose.connection.host));

  const keys = ['ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_DEPARTMENT'];
  const previousValues = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const previousEnvModule = require.cache[envPath];
  const previousSeedModule = require.cache[seedAdminPath];

  Object.assign(process.env, {
    ADMIN_NAME: 'Seed Configuration Administrator',
    ADMIN_EMAIL: 'seed-config@example.com',
    ADMIN_PASSWORD: 'Seed-Config-Admin-Password-2026!',
    ADMIN_DEPARTMENT: 'IT',
  });
  delete require.cache[envPath];
  delete require.cache[seedAdminPath];

  try {
    const env = require(envPath);
    const { seedAdmin } = require(seedAdminPath);
    assert.deepEqual(keys.map((key) => env[key]), [
      'Seed Configuration Administrator',
      'seed-config@example.com',
      'Seed-Config-Admin-Password-2026!',
      'IT',
    ]);

    const result = await seedAdmin();

    assert.equal(result.created, true);
    assert.equal(result.user.name, 'Seed Configuration Administrator');
    assert.equal(result.user.email, 'seed-config@example.com');
    assert.equal(result.user.department, 'IT');
    assert.notEqual(result.user.password, process.env.ADMIN_PASSWORD);
  } finally {
    for (const key of keys) {
      if (previousValues[key] === undefined) delete process.env[key];
      else process.env[key] = previousValues[key];
    }

    if (previousEnvModule) require.cache[envPath] = previousEnvModule;
    else delete require.cache[envPath];
    if (previousSeedModule) require.cache[seedAdminPath] = previousSeedModule;
    else delete require.cache[seedAdminPath];
  }
});
