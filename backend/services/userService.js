const mongoose = require('mongoose');
const User = require('../models/User');
const roles = require('../constants/roles');
const AppError = require('../utils/appError');
const { ensureCounter, incrementCounter } = require('../utils/mongoCounter');
const { runTransaction, ADMIN_GUARD_COUNTER, pagination } = require('./ticketService');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function assertActiveAdministrator(user, session) {
  const current = await User.findOne({
    _id: user._id,
    role: roles.ADMIN,
    isActive: true,
  }).session(session || null);
  if (!current) throw new AppError('Administrator access is required.', 403);
  return current;
}

async function listUsers(actor, options) {
  if (actor.role !== roles.ADMIN) throw new AppError('Administrator access is required.', 403);
  await assertActiveAdministrator(actor);
  const filter = {};
  if (options.role) filter.role = options.role;
  if (options.isActive !== undefined) filter.isActive = options.isActive;
  if (options.q) {
    const expression = new RegExp(escapeRegex(options.q), 'i');
    filter.$or = [{ name: expression }, { email: expression }, { department: expression }];
  }
  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({
        [options.sortBy]: options.sortOrder === 'asc' ? 1 : -1,
        _id: options.sortOrder === 'asc' ? 1 : -1,
      })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .exec(),
    User.countDocuments(filter),
  ]);
  return { items, pagination: pagination(options.page, options.limit, total) };
}

async function getUser(actor, id) {
  await assertActiveAdministrator(actor);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('A valid user id is required.', 400);
  }
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404);
  return user;
}

async function createManagedUser(actor, input) {
  await ensureCounter(ADMIN_GUARD_COUNTER);
  return runTransaction(async (session) => {
    await incrementCounter(ADMIN_GUARD_COUNTER, session);
    await assertActiveAdministrator(actor, session);
    const [user] = await User.create([{
      name: input.name,
      email: input.email.trim().toLowerCase(),
      password: input.password,
      department: input.department,
      role: input.role,
      isActive: true,
    }], { session });
    return user;
  });
}

async function updateManagedUser(actor, id, changes) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('A valid user id is required.', 400);
  }
  await ensureCounter(ADMIN_GUARD_COUNTER);
  return runTransaction(async (session) => {
    await incrementCounter(ADMIN_GUARD_COUNTER, session);
    await assertActiveAdministrator(actor, session);
    const user = await User.findById(id).session(session);
    if (!user) throw new AppError('User not found.', 404);

    const nextRole = changes.role === undefined ? user.role : changes.role;
    const nextActive = changes.isActive === undefined ? user.isActive : changes.isActive;
    const isLosingActiveAdministrator = user.role === roles.ADMIN
      && user.isActive
      && (nextRole !== roles.ADMIN || nextActive !== true);

    if (isLosingActiveAdministrator) {
      const activeAdministrators = await User.countDocuments({
        role: roles.ADMIN,
        isActive: true,
      }).session(session);
      if (activeAdministrators <= 1) {
        throw new AppError('The last active administrator cannot be deactivated or demoted.', 409);
      }
    }

    if (changes.role !== undefined) user.role = changes.role;
    if (changes.isActive !== undefined) user.isActive = changes.isActive;
    await user.save({ session });
    return user;
  });
}

module.exports = { listUsers, getUser, createManagedUser, updateManagedUser };
