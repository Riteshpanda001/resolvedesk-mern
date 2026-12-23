const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  ticket: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    immutable: true,
  },
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  action: {
    type: String,
    required: true,
    maxlength: 80,
  },
  before: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  after: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
}, {
  timestamps: { createdAt: true, updatedAt: false },
  strict: 'throw',
  toJSON: {
    transform(_doc, result) {
      result.id = result._id.toString();
      delete result._id;
      delete result.__v;
      return result;
    },
  },
});

activitySchema.index({ ticket: 1, createdAt: -1 });
activitySchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.models.Activity || mongoose.model('Activity', activitySchema);
