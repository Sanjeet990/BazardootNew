const mongoose = require('mongoose');

const DepartmentContactSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
  },
  { _id: false }
);

const FooterLinkSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: ['internal', 'external'], default: 'internal' },
    target: { type: String, required: true, trim: true },
    openInNewTab: { type: Boolean, default: false },
  },
  { _id: false }
);

const FooterColumnSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    title: { type: String, required: true, trim: true },
    links: { type: [FooterLinkSchema], default: [] },
  },
  { _id: false }
);

const SiteSettingSchema = new mongoose.Schema(
  {
    contactDetails: {
      phone: { type: String, default: '+91 79030 03794', trim: true },
      email: { type: String, default: 'support@bazardoot.com', trim: true, lowercase: true },
      address: { type: String, default: 'Bazardoot Headquarters, New Delhi, India', trim: true },
      departments: {
        type: [DepartmentContactSchema],
        default: [
          { name: 'Sales Team', phone: '+91 79030 03791', email: 'sales@bazardoot.com' },
          { name: 'Customer Support', phone: '+91 79030 03792', email: 'support@bazardoot.com' },
          { name: 'Billing Team', phone: '+91 79030 03793', email: 'billing@bazardoot.com' },
        ],
      },
    },
    aboutUs: {
      title: { type: String, default: 'About Bazardoot Ecommerce', trim: true },
      content: {
        type: String,
        default:
          '<h2>Welcome to Bazardoot</h2><p>Bazardoot is an advanced, multi-tier ecommerce ecosystem designed to empower local merchants, state/district operational nodes, and everyday shoppers across India. Our goal is to connect community-level commerce with nationwide digital scale.</p>',
      },
      updatedAt: { type: Date, default: Date.now },
    },
    privacyPolicy: {
      title: { type: String, default: 'Privacy Policy', trim: true },
      content: {
        type: String,
        default:
          '<h2>Privacy Policy</h2><p>Your privacy is important to Bazardoot. This policy explains how we collect, use, store, and protect your personal information when you use our platform and services.</p>',
      },
      updatedAt: { type: Date, default: Date.now },
    },
    returnPolicy: {
      title: { type: String, default: 'Return Policy', trim: true },
      content: {
        type: String,
        default:
          '<h2>Return Policy</h2><p>We strive to ensure complete satisfaction with every order. Eligible items may be returned within the applicable return window in unused, original packaging subject to seller and category guidelines.</p>',
      },
      updatedAt: { type: Date, default: Date.now },
    },
    refundPolicy: {
      title: { type: String, default: 'Refund Policy', trim: true },
      content: {
        type: String,
        default:
          '<h2>Refund Policy</h2><p>Once a returned item is inspected and approved, or an order is cancelled prior to dispatch, refunds are processed back to your original payment method within standard banking timelines.</p>',
      },
      updatedAt: { type: Date, default: Date.now },
    },
    footerColumns: {
      type: [FooterColumnSchema],
      default: [],
    },
    walletEnabled: {
      type: Boolean,
      default: true,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: 'sitesettings',
  }
);

module.exports = mongoose.model('SiteSetting', SiteSettingSchema);
