const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const roles = require('../constants/roles');
const User = require('../models/User');
const passwordValidationError = require('../utils/passwordValidation');

function normalizeAdminConfig(config) {
  const name = config.ADMIN_NAME && config.ADMIN_NAME.trim();
  const email = config.ADMIN_EMAIL && config.ADMIN_EMAIL.trim().toLowerCase();
  const password = config.ADMIN_PASSWORD;
  const department = config.ADMIN_DEPARTMENT && config.ADMIN_DEPARTMENT.trim();

  if (!name || !email || !password || !department) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_DEPARTMENT must be configured.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  const passwordError = passwordValidationError(password);
  if (passwordError) throw new Error(`ADMIN_PASSWORD is invalid: ${passwordError}`);

  return { name, email, password, department };
}

async function seedAdmin(config = env) {
  const administrator = normalizeAdminConfig(config);
  const existing = await User.findOne({ email: administrator.email });
  if (existing) {
    if (existing.role !== roles.ADMIN) {
      throw new Error('The configured ADMIN_EMAIL belongs to a non-administrator account.');
    }
    return { user: existing, created: false };
  }

  const existingAdministrator = await User.findOne({ role: roles.ADMIN });
  if (existingAdministrator) {
    throw new Error('An administrator already exists; refusing to seed a second administrator.');
  }

  try {
    const user = await User.create({
      ...administrator,
      role: roles.ADMIN,
      isActive: true,
    });
    return { user, created: true };
  } catch (error) {
    if (error.code !== 11000) throw error;

    const concurrentUser = await User.findOne({ email: administrator.email });
    if (concurrentUser && concurrentUser.role === roles.ADMIN) {
      return { user: concurrentUser, created: false };
    }
    throw error;
  }
}

async function main() {
  if (!env.mongoUri) throw new Error('MONGO_URI must be configured before seeding an administrator.');
  await connectDB(env.mongoUri);
  try {
    const { user, created } = await seedAdmin(env);
    console.log(created
      ? `Administrator account created for ${user.email}.`
      : `Administrator account already exists for ${user.email}.`);
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Administrator seed failed.', error);
    process.exitCode = 1;
  }).finally(async () => {
    if (mongoose.connection.readyState !== 0) await disconnectDB();
  });
}

module.exports = { seedAdmin, normalizeAdminConfig };
