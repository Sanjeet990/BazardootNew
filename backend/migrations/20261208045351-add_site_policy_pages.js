module.exports = {
  /**
   * Run the migration: Add privacyPolicy, returnPolicy, and refundPolicy to sitesettings
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existing = await db.collection('sitesettings').findOne({});
    const now = new Date();
    const policyDefaults = {
      privacyPolicy: {
        title: 'Privacy Policy',
        content:
          '<h2>Privacy Policy</h2><p>Your privacy is important to Bazardoot. This policy explains how we collect, use, store, and protect your personal information when you use our platform and services.</p>',
        updatedAt: now,
      },
      returnPolicy: {
        title: 'Return Policy',
        content:
          '<h2>Return Policy</h2><p>We strive to ensure complete satisfaction with every order. Eligible items may be returned within the applicable return window in unused, original packaging subject to seller and category guidelines.</p>',
        updatedAt: now,
      },
      refundPolicy: {
        title: 'Refund Policy',
        content:
          '<h2>Refund Policy</h2><p>Once a returned item is inspected and approved, or an order is cancelled prior to dispatch, refunds are processed back to your original payment method within standard banking timelines.</p>',
        updatedAt: now,
      },
    };

    if (existing) {
      const updates = {};
      if (!existing.privacyPolicy) updates.privacyPolicy = policyDefaults.privacyPolicy;
      if (!existing.returnPolicy) updates.returnPolicy = policyDefaults.returnPolicy;
      if (!existing.refundPolicy) updates.refundPolicy = policyDefaults.refundPolicy;
      if (Object.keys(updates).length > 0) {
        await db.collection('sitesettings').updateOne({ _id: existing._id }, { $set: updates });
      }
    }
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('sitesettings').updateMany(
      {},
      { $unset: { privacyPolicy: '', returnPolicy: '', refundPolicy: '' } }
    );
  },
};
