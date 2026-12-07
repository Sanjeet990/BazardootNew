const mongoose = require('mongoose');

const RoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    // Numerical hierarchy level (Higher numbers manage lower numbers)
    level: {
      type: Number,
      required: true,
      default: 10,
    },
    // Direct supervisor / parent role in organizational tree
    parentRole: {
      type: String,
      default: null,
    },
    // Department segregation (Governance, Regional Operations, Sales, Billing, Support, Logistics, Customer)
    department: {
      type: String,
      required: true,
      enum: [
        'executive',
        'regional_operations',
        'commercial',
        'sales',
        'billing',
        'customer_support',
        'logistics',
        'customer',
      ],
      default: 'customer',
    },
    // Geographic or entity scope
    scope: {
      type: String,
      enum: ['global', 'state', 'district', 'franchise', 'store', 'customer'],
      default: 'customer',
    },
    permissions: [
      {
        type: String,
        trim: true,
      },
    ],
    // Document types required for users onboarding into this role
    requiredDocuments: [
      {
        _id: false,
        code: {
          type: String,
          required: true,
          trim: true,
        },
        isMandatory: {
          type: Boolean,
          default: true,
        },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
RoleSchema.index({ level: -1 });
RoleSchema.index({ department: 1 });

module.exports = mongoose.model('Role', RoleSchema);
