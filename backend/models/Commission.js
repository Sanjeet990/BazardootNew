const mongoose = require('mongoose');

/**
 * Global commission configuration per partner role.
 * Exactly one configuration is allowed per role (enforced by a unique index
 * created in the migration). Super Admin / Admin can manage these values.
 */
const CommissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: [true, 'Partner role is required'],
      enum: ['seller', 'franchise', 'delivery_partner'],
      trim: true,
    },
    commissionType: {
      type: String,
      enum: ['flat', 'percent'],
      default: 'flat',
    },
    amount: {
      type: Number,
      required: [true, 'Commission amount is required'],
      min: [0, 'Commission amount cannot be negative'],
      default: 0,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Commission', CommissionSchema);
