const mongoose = require('mongoose');
const ticketValues = require('../constants/tickets');

const ticketSchema = new mongoose.Schema({
  ticketNumber: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 5,
    maxlength: 200,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 10000,
  },
  type: {
    type: String,
    required: true,
    enum: ticketValues.TYPES,
  },
  category: {
    type: String,
    required: true,
    enum: ticketValues.CATEGORIES,
  },
  priority: {
    type: String,
    required: true,
    enum: ticketValues.PRIORITIES,
    default: 'medium',
  },
  severity: {
    type: String,
    required: true,
    enum: ticketValues.SEVERITIES,
    default: 'medium',
  },
  status: {
    type: String,
    required: true,
    enum: ticketValues.STATUSES,
    default: 'open',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  affectedService: {
    type: String,
    trim: true,
    maxlength: 120,
    default: null,
  },
  resolutionNotes: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: null,
  },
  resolvedAt: {
    type: Date,
    default: null,
  },
  closedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
  strict: 'throw',
  toJSON: {
    transform(_doc, result) {
      result.id = result._id.toString();
      result.version = result.__v;
      delete result._id;
      delete result.__v;
      return result;
    },
  },
});

ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1 });
ticketSchema.index({ type: 1, category: 1 });

module.exports = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);
