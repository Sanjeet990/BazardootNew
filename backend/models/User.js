const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide full name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide email address'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,})+$/,
        'Please provide a valid email address',
      ],
    },
    mobile: {
      type: String,
      required: [true, 'Please provide mobile number'],
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      minlength: [5, 'Password must be at least 5 characters'],
      select: false, // Do not return password by default in queries
    },
    // Primary array of role names for fast permission checks
    roles: [
      {
        type: String,
        trim: true,
        default: ['customer'],
      },
    ],
    // Detailed assigned roles with department & state/district jurisdiction
    assignedRoles: [
      {
        role: {
          type: String,
          required: true,
        },
        department: {
          type: String,
        },
        jurisdiction: {
          state: { type: String, trim: true },
          district: { type: String, trim: true },
          franchiseCode: { type: String, trim: true },
        },
        isActive: {
          type: Boolean,
          default: true,
        },
      },
    ],
    isVerified: {
      email: {
        type: Boolean,
        default: false,
      },
      mobile: {
        type: Boolean,
        default: false,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    googleId: {
      type: String,
      sparse: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook: Enforce mandatory customer role & hash password with salt
UserSchema.pre('save', async function (next) {
  // Ensure mandatory 'customer' role is always present for every user
  if (!this.roles || !Array.isArray(this.roles) || this.roles.length === 0) {
    this.roles = ['customer'];
  } else if (!this.roles.includes('customer')) {
    this.roles.push('customer');
  }

  if (!this.isModified('password') || !this.password) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
