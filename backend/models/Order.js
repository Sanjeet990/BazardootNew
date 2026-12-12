const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, trim: true, default: '' },
    sku: { type: String, trim: true, default: '' },
    variantId: { type: String, default: null },
    variantName: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    offerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer', default: null },
    offerName: { type: String, trim: true, default: '' },
    offerDiscount: { type: Number, default: 0, min: 0 },
    unitPriceAfterOffer: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    cgstRate: { type: Number, default: 0, min: 0 },
    cgstAmount: { type: Number, default: 0, min: 0 },
    sgstRate: { type: Number, default: 0, min: 0 },
    sgstAmount: { type: Number, default: 0, min: 0 },
    igstRate: { type: Number, default: 0, min: 0 },
    igstAmount: { type: Number, default: 0, min: 0 },
    isGstInclusive: { type: Boolean, default: true },
    lineTotal: { type: Number, required: true, min: 0 },
    platformCommissionPerUnit: { type: Number, default: 0, min: 0 },
    platformCommissionTotal: { type: Number, default: 0, min: 0 },
    isReturnable: { type: Boolean, default: true },
    returnWindowDays: { type: Number, default: 7, min: 0 },
    isReplaceable: { type: Boolean, default: true },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerName: { type: String, trim: true, default: '' },
    sellerState: { type: String, trim: true, default: '' },
    sellerDistrict: { type: String, trim: true, default: '' },
    franchiseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    franchiseName: { type: String, trim: true, default: '' },
    // Delivery partner (doot) assigned to fulfil this order. Their commission
    // payout is created when they are assigned and becomes eligible after delivery.
    deliveryPartnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    deliveryPartnerName: { type: String, trim: true, default: '' },
    // Earliest date the partner payouts for this order become payable
    // (deliveredAt + return window + 3 day cooling-off period).
    payoutEligibleAt: { type: Date, default: null, index: true },
    payoutsReleasedAt: { type: Date, default: null },
    // When an admin releases payout early, the return window is closed for the customer.
    payoutReleasedEarlyAt: { type: Date, default: null },
    payoutReleasedEarlyBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isQuickOrder: { type: Boolean, default: false },
    items: { type: [OrderItemSchema], required: true },

    deliveryAddress: {
      label: { type: String, trim: true, default: '' },
      fullName: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      addressLine1: { type: String, trim: true, default: '' },
      addressLine2: { type: String, trim: true, default: '' },
      landmark: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      district: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },

    shippingModeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ShippingMode',
      default: null,
    },
    shippingModeName: { type: String, trim: true, default: '' },
    shippingScope: { type: String, trim: true, default: '' },

    // Stored separately for accurate seller payout
    totalShippingCharge: { type: Number, default: 0, min: 0 },
    sellerShippingContribution: { type: Number, default: 0, min: 0 },
    customerShippingPayable: { type: Number, default: 0, min: 0 },

    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponCode: { type: String, trim: true, uppercase: true, default: '' },
    couponDiscount: { type: Number, default: 0, min: 0 },

    itemsSubtotal: { type: Number, required: true, min: 0 },
    offerDiscountTotal: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    cgstTotal: { type: Number, default: 0, min: 0 },
    sgstTotal: { type: Number, default: 0, min: 0 },
    igstTotal: { type: Number, default: 0, min: 0 },
    taxType: {
      type: String,
      enum: ['intra_state', 'inter_state'],
      default: 'inter_state',
    },
    grandTotal: { type: Number, required: true, min: 0 },

    paymentMethod: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    paymentGatewayOrderId: { type: String, trim: true, default: '' },
    paymentSessionId: { type: String, trim: true, default: '' },
    paymentDetails: { type: mongoose.Schema.Types.Mixed, default: {} },

    orderStatus: {
      type: String,
      enum: ['payment_pending', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'rejected', 'cancelled', 'failed'],
      default: 'placed',
      index: true,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    statusHistory: [
      {
        _id: false,
        status: { type: String, required: true, trim: true },
        note: { type: String, trim: true, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        updatedByRole: { type: String, trim: true, default: '' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', OrderSchema);
