const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const roles = require('../constants/roles');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  department: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  role: {
    type: String,
    enum: Object.values(roles),
    default: roles.EMPLOYEE,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
    required: true,
  },
}, {
  timestamps: true,
  toJSON: {
    transform(_doc, result) {
      result.id = result._id.toString();
      delete result._id;
      delete result.password;
      delete result.__v;
      return result;
    },
  },
});

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
