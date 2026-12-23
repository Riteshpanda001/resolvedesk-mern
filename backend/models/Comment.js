const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  ticket: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
    immutable: true,
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  body: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 5000,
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

commentSchema.index({ ticket: 1, createdAt: 1 });

module.exports = mongoose.models.Comment || mongoose.model('Comment', commentSchema);
