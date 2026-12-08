const mongoose = require('mongoose');

/**
 * Indian GST rate slab. Seeded through migrations and managed by
 * Super Admin / Admin so future rate changes are possible from the panel.
 */
const GstSlabSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'GST label is required'],
      unique: true,
      trim: true,
    },
    rate: {
      type: Number,
      required: [true, 'GST rate is required'],
      min: [0, 'GST rate cannot be negative'],
      max: [100, 'GST rate cannot exceed 100'],
      unique: true,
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
    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('GstSlab', GstSlabSchema);
