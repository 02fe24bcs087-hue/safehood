const mongoose = require('mongoose');

/**
 * User Schema: stores citizens (customers), admins, and management workers.
 * Passwords are stored as bcrypt hashes (never plain text).
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Never returned unless explicitly requested with .select('+password')
    },
    role: {
      type: String,
      enum: ['customer', 'admin', 'worker'],
      default: 'customer',
    },
    notificationsEnabled: {
      type: Boolean,
      default: true,
    },
    language: {
      type: String,
      enum: ['en', 'hi'],
      default: 'en',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('User', userSchema);
