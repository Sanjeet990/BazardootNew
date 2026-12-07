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
  },
  {
    timestamps: true,
    collection: 'sitesettings',
  }
);

module.exports = mongoose.model('SiteSetting', SiteSettingSchema);
