const mongoose = require('mongoose');

const RoleFaqSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: [true, 'FAQ question is required'],
      trim: true,
    },
    answer: {
      type: String,
      required: [true, 'FAQ answer is required'],
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

const RoleVideoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Video title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ['youtube', 'upload'],
      required: true,
    },
    youtubeUrl: {
      type: String,
      default: '',
      trim: true,
    },
    youtubeVideoId: {
      type: String,
      default: '',
      trim: true,
    },
    fileName: {
      type: String,
      default: '',
    },
    originalName: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      default: '',
    },
    size: {
      type: Number,
      default: 0,
    },
    filePath: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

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
    // Role-specific FAQs managed by Admin
    faqs: [RoleFaqSchema],
    // Role-specific Training / Onboarding Videos (YouTube links or direct uploads)
    videos: [RoleVideoSchema],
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
