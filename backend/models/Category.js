const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    parents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        default: [],
      },
    ],
    coverImage: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: 'Package',
      trim: true,
    },
    // Fixed platform commission (in INR) applied to this category.
    platformCommission: {
      type: Number,
      min: [0, 'Platform commission cannot be negative'],
      default: 0,
    },
    // Default GST slab for products in this category.
    gstSlab: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GstSlab',
      default: null,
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

module.exports = mongoose.model('Category', CategorySchema);
