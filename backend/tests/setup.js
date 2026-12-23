const mongoose = require('mongoose');
const { before, beforeEach, after } = require('node:test');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-with-at-least-32-bytes';
process.env.JWT_EXPIRES_IN = '15m';

const { connectDB, disconnectDB } = require('../config/db');

let replicaSet;
let testMongoUri;

before(async () => {
  if (!process.env.MONGOMS_SYSTEM_BINARY) {
    throw new Error('MONGOMS_SYSTEM_BINARY must point to an installed MongoDB executable.');
  }
  process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
  process.env.MONGOMS_DISABLE_POSTINSTALL = '1';

  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
  });
  testMongoUri = replicaSet.getUri('resolvedesk_test');
  await connectDB(testMongoUri);
}, 600000);

beforeEach(async () => {
  if (mongoose.connection.readyState !== 1) {
    await connectDB(testMongoUri);
  }

  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

after(async () => {
  try {
    await disconnectDB();
  } finally {
    if (replicaSet) await replicaSet.stop();
  }
}, 600000);
