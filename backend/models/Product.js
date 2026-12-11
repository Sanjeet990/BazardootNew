const mongoose = require('mongoose');

const ProductVariantSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, uppercase: true, default: '' },
    name: { type: String, trim: true, required: true },
    attributes: [
      {
        _id: false,
        key: { type: String, trim: true, required: true },
        value: { type: String, trim: true, required: true },
      },
    ],
    mrp: { type: Number, min: 0, default: 0 },
    sellingPrice: { type: Number, min: 0, default: 0 },
    stockQuantity: { type: Number, min: 0, default: 0 },
    image: { type: String, trim: true, default: '' },
    images: [{ type: String, trim: true }],
  },
  { _id: true }
);

const ProductSpecificationSchema = new mongoose.Schema(
  {
    key: { type: String, trim: true, required: true },
    value: { type: String, trim: true, required: true },
  },
  { _id: false }
);

const ProductSchema = new mongoose.Schema(
  {
    // Ownership & Approval
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Seller is required'],
      index: true,
    },
    sellerName: {
      type: String,
      trim: true,
      default: '',
    },
    sellerState: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    sellerDistrict: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvalNote: {
      type: String,
      trim: true,
      default: '',
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    appealReason: {
      type: String,
      trim: true,
      default: '',
    },
    appealedAt: {
      type: Date,
      default: null,
    },
    appealedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Basic & Catalog Identity
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      index: true,
    },
    slug: {
      type: String,
      required: [true, 'Product slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },
    barcode: {
      type: String,
      trim: true,
      default: '',
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    manufacturer: {
      type: String,
      trim: true,
      default: '',
    },
    modelNumber: {
      type: String,
      trim: true,
      default: '',
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    subCategoryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    shortDescription: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    highlights: [
      {
        type: String,
        trim: true,
      },
    ],
    tags: [
      {
        type: String,
        trim: true,
      },
    ],

    // Media & Visuals (Media Gallery IDs or URLs)
    coverImage: {
      type: String,
      trim: true,
      default: '',
    },
    images: [
      {
        type: String,
        trim: true,
      },
    ],
    videoUrl: {
      type: String,
      trim: true,
      default: '',
    },

    // Pricing, GST & Commission
    mrp: {
      type: Number,
      required: [true, 'MRP is required'],
      min: [0, 'MRP cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    costPrice: {
      type: Number,
      min: [0, 'Cost price cannot be negative'],
      default: 0,
    },
    discountPercent: {
      type: Number,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%'],
      default: 0,
    },
    gstSlab: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GstSlab',
      default: null,
    },
    gstRate: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    isGstInclusive: {
      type: Boolean,
      default: true,
    },
    hsnCode: {
      type: String,
      trim: true,
      default: '',
    },

    // Promotions (Offers)
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
    },

    // Inventory, Units & Order Limits
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Unit',
      default: null,
    },
    unitValue: {
      type: Number,
      min: [0, 'Unit value cannot be negative'],
      default: 1,
    },
    stockQuantity: {
      type: Number,
      min: [0, 'Stock quantity cannot be negative'],
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      min: [0, 'Low stock threshold cannot be negative'],
      default: 5,
    },
    trackInventory: {
      type: Boolean,
      default: true,
    },
    minOrderQuantity: {
      type: Number,
      min: [1, 'Minimum order quantity must be at least 1'],
      default: 1,
    },
    maxOrderQuantity: {
      type: Number,
      min: [0, 'Maximum order quantity cannot be negative'],
      default: 0,
    },

    // Variants & Specifications
    hasVariants: {
      type: Boolean,
      default: false,
    },
    variants: {
      type: [ProductVariantSchema],
      default: [],
    },
    specifications: {
      type: [ProductSpecificationSchema],
      default: [],
    },

    // Shipping & Package Dimensions
    weight: {
      type: Number,
      min: [0, 'Weight cannot be negative'],
      default: 500,
    },
    weightUnit: {
      type: String,
      enum: ['g', 'kg'],
      default: 'g',
    },
    length: {
      type: Number,
      min: [0, 'Length cannot be negative'],
      default: 15,
    },
    width: {
      type: Number,
      min: [0, 'Width cannot be negative'],
      default: 12,
    },
    height: {
      type: Number,
      min: [0, 'Height cannot be negative'],
      default: 8,
    },
    isFreeShipping: {
      type: Boolean,
      default: false,
    },
    sellerShippingContribution: {
      type: Number,
      min: [0, 'Seller shipping contribution cannot be negative'],
      default: 0,
    },
    shippingCharge: {
      type: Number,
      min: [0, 'Shipping charge cannot be negative'],
      default: 0,
    },

    // Compliance, Origin, Warranty & Return Policy
    countryOfOrigin: {
      type: String,
      trim: true,
      default: 'India',
    },
    isReturnable: {
      type: Boolean,
      default: true,
    },
    returnWindowDays: {
      type: Number,
      min: [0, 'Return window cannot be negative'],
      default: 7,
    },
    isReplaceable: {
      type: Boolean,
      default: true,
    },
    warrantyPeriod: {
      type: String,
      trim: true,
      default: '',
    },
    manufacturingDate: {
      type: Date,
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    fssaiLicenseNo: {
      type: String,
      trim: true,
      default: '',
    },
    isFragile: {
      type: Boolean,
      default: false,
    },
    requiresPrescription: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isQuickProduct: {
      type: Boolean,
      default: false,
      index: true,
    },

    // SEO & Meta
    metaTitle: {
      type: String,
      trim: true,
      default: '',
    },
    metaDescription: {
      type: String,
      trim: true,
      default: '',
    },
    metaKeywords: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Product', ProductSchema);
