const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const BusinessLocationFields = {
  businessName: {
    type: String,
    default: '',
    trim: true,
  },
  gstNumber: {
    type: String,
    default: '',
    trim: true,
    uppercase: true,
  },
  contactPhone: {
    type: String,
    default: '',
    trim: true,
  },
  addressLine1: {
    type: String,
    default: '',
    trim: true,
  },
  addressLine2: {
    type: String,
    default: '',
    trim: true,
  },
  landmark: {
    type: String,
    default: '',
    trim: true,
  },
  city: {
    type: String,
    default: '',
    trim: true,
  },
  district: {
    type: String,
    default: '',
    trim: true,
  },
  state: {
    type: String,
    default: '',
    trim: true,
  },
  pincode: {
    type: String,
    default: '',
    trim: true,
  },
  latitude: {
    type: Number,
    default: null,
    min: [-90, 'Latitude must be between -90 and 90'],
    max: [90, 'Latitude must be between -90 and 90'],
  },
  longitude: {
    type: Number,
    default: null,
    min: [-180, 'Longitude must be between -180 and 180'],
    max: [180, 'Longitude must be between -180 and 180'],
  },
  country: {
    type: String,
    default: 'India',
    trim: true,
  },
  updatedAt: {
    type: Date,
    default: null,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
};

const BusinessLocationSchema = new mongoose.Schema(BusinessLocationFields, { _id: false });

const SellerStoreLocationSchema = new mongoose.Schema(
  {
    ...BusinessLocationFields,
    fssaiLicenseNo: {
      type: String,
      default: '',
      trim: true,
    },
    storeTiming: {
      is24Hours: {
        type: Boolean,
        default: false,
      },
      openTime: {
        type: String,
        default: '',
        trim: true,
      },
      closeTime: {
        type: String,
        default: '',
        trim: true,
      },
    },
  },
  { _id: false }
);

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
    // Direct geographic jurisdiction assignments for SPM (State Project Manager)
    assignedStates: [
      {
        type: String,
        trim: true,
      },
    ],
    // Direct geographic jurisdiction assignments for DPM (District Project Manager)
    assignedDistricts: [
      {
        _id: false,
        state: { type: String, required: true, trim: true },
        district: { type: String, required: true, trim: true },
      },
    ],
    // Direct serviceable area assignments for Seller (All India, States, Districts, or Pin Codes)
    sellerServiceAreas: {
      isAllIndia: {
        type: Boolean,
        default: false,
      },
      states: [
        {
          type: String,
          trim: true,
        },
      ],
      districts: [
        {
          _id: false,
          state: { type: String, required: true, trim: true },
          district: { type: String, required: true, trim: true },
        },
      ],
      pincodes: [
        {
          type: String,
          trim: true,
        },
      ],
    },
    // Geofenced service area for Franchise (GeoJSON Polygon)
    franchiseServiceArea: {
      name: {
        type: String,
        trim: true,
        default: '',
      },
      searchLocation: {
        type: String,
        trim: true,
        default: '',
      },
      center: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
      areaSqKm: {
        type: Number,
        default: 0,
      },
      geometry: {
        type: {
          type: String,
          enum: ['Polygon'],
        },
        coordinates: {
          type: [[[Number]]],
          default: undefined,
        },
      },
      updatedAt: {
        type: Date,
        default: null,
      },
    },
    // Physical Store / Dispatch Address & Timing for Seller (with separate indexed pincode)
    sellerStoreAddress: {
      type: SellerStoreLocationSchema,
      default: () => ({}),
    },
    // Physical Office / Hub Address for Franchise (with separate indexed pincode)
    franchiseOfficeAddress: {
      type: BusinessLocationSchema,
      default: () => ({}),
    },
    walletBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    // null = inherit global SiteSetting.walletEnabled; true/false = per-user override (preferred over global)
    walletEnabled: {
      type: Boolean,
      default: null,
    },
    // Uploaded KYC / Compliance documents
    documents: [
      {
        _id: false,
        code: {
          type: String,
          required: true,
          trim: true,
          lowercase: true,
        },
        fileName: {
          type: String,
          required: true,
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
          required: true,
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          default: null,
        },
      },
    ],
    // Saved Bank Details (Admin managed)
    bankDetails: [
      new mongoose.Schema(
        {
          bankName: {
            type: String,
            required: [true, 'Bank name is required'],
            trim: true,
          },
          branchName: {
            type: String,
            required: [true, 'Branch name is required'],
            trim: true,
          },
          ifsc: {
            type: String,
            required: [true, 'IFSC code is required'],
            trim: true,
            uppercase: true,
          },
          accountName: {
            type: String,
            required: [true, 'Account holder name is required'],
            trim: true,
          },
          accountNumber: {
            type: String,
            required: [true, 'Account number is required'],
            trim: true,
          },
          upiId: {
            type: String,
            default: '',
            trim: true,
          },
        },
        { timestamps: true }
      ),
    ],
    // Saved Indian Shipping / Delivery Addresses
    addresses: [
      new mongoose.Schema(
        {
          label: {
            type: String,
            enum: ['Home', 'Work', 'Other'],
            default: 'Home',
            trim: true,
          },
          recipientName: {
            type: String,
            required: [true, 'Recipient full name is required'],
            trim: true,
          },
          mobile: {
            type: String,
            required: [true, '10-digit Indian mobile number is required'],
            trim: true,
          },
          alternateMobile: {
            type: String,
            default: '',
            trim: true,
          },
          addressLine1: {
            type: String,
            required: [true, 'Flat, House No., Building, or Street is required'],
            trim: true,
          },
          addressLine2: {
            type: String,
            default: '',
            trim: true,
          },
          landmark: {
            type: String,
            default: '',
            trim: true,
          },
          city: {
            type: String,
            required: [true, 'City / Town / Village is required'],
            trim: true,
          },
          district: {
            type: String,
            required: [true, 'District is required'],
            trim: true,
          },
          state: {
            type: String,
            required: [true, 'State / Union Territory is required'],
            trim: true,
          },
          pincode: {
            type: String,
            required: [true, '6-digit Indian PIN code is required'],
            trim: true,
          },
          latitude: {
            type: Number,
            default: null,
            min: [-90, 'Latitude must be between -90 and 90'],
            max: [90, 'Latitude must be between -90 and 90'],
          },
          longitude: {
            type: Number,
            default: null,
            min: [-180, 'Longitude must be between -180 and 180'],
            max: [180, 'Longitude must be between -180 and 180'],
          },
          country: {
            type: String,
            default: 'India',
            trim: true,
          },
          deliveryInstructions: {
            type: String,
            default: '',
            trim: true,
          },
          isDefault: {
            type: Boolean,
            default: false,
          },
          addedBy: {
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
      ),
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

UserSchema.index({ 'franchiseServiceArea.geometry': '2dsphere' }, { sparse: true });
UserSchema.index({ 'sellerStoreAddress.pincode': 1 }, { sparse: true });
UserSchema.index({ 'franchiseOfficeAddress.pincode': 1 }, { sparse: true });

module.exports = mongoose.model('User', UserSchema);
