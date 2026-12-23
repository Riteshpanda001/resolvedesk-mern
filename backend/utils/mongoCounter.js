const Counter = require('../models/Counter');

async function ensureCounter(name) {
  try {
    await Counter.updateOne(
      { _id: name },
      { $setOnInsert: { sequence: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000 || !(await Counter.exists({ _id: name }))) throw error;
  }
}

async function incrementCounter(name, session) {
  const counter = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { sequence: 1 } },
    { returnDocument: 'after', session },
  );
  if (!counter) throw new Error(`Counter '${name}' is not initialized.`);
  return counter.sequence;
}

module.exports = { ensureCounter, incrementCounter };
