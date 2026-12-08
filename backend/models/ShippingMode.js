const mongoose = require('mongoose');

const PricingRuleSchema = new mongoose.Schema(
  {
    minWeight: { type: Number, required: true, min: 0 },
    maxWeight: { type: Number, required: true, min: 0 },
    length: { type: Number, required: true, min: 0 },
    width: { type: Number, required: true, min: 0 },
    height: { type: Number, required: true, min: 0 },
    minPrice: { type: Number, required: true, min: 0 },
    maxPrice: { type: Number, required: true, min: 0 },
    shippingCharge: { type: Number, required: true, min: 0 },
    courierShippingCharge: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const ShippingModeSchema = new mongoose.Schema(
  {
    shippingName: {
      type: String,
      required: [true, 'Shipping name is required'],
      trim: true,
    },
    shippingTime: {
      type: String,
      required: [true, 'Shipping time is required'],
      trim: true,
    },
    deliveryTime: {
      type: String,
      required: [true, 'Delivery time is required'],
      trim: true,
    },
    isInstantShipping: {
      type: Boolean,
      default: false,
    },
    isFreeShipping: {
      type: Boolean,
      default: false,
    },
    scope: {
      type: String,
      enum: ['Same Pin', 'Same District', 'Same State', 'All India'],
      required: [true, 'Scope of shipping is required'],
      default: 'Same Pin',
    },
    pricingRules: {
      type: [PricingRuleSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'shippingmodes',
  }
);

module.exports = mongoose.model('ShippingMode', ShippingModeSchema);
