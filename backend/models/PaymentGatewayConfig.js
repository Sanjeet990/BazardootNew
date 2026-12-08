const mongoose = require('mongoose');

const PaymentGatewayConfigSchema = new mongoose.Schema(
  {
    gatewayId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    isEnabled: {
      type: Boolean,
      default: false,
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PaymentGatewayConfig', PaymentGatewayConfigSchema);
