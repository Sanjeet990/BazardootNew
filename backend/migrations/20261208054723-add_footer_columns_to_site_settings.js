module.exports = {
  /**
   * Run the migration: Seed dynamic footerColumns on sitesettings
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existing = await db.collection('sitesettings').findOne({});
    if (!existing || (Array.isArray(existing.footerColumns) && existing.footerColumns.length > 0)) {
      return;
    }

    const footerColumns = [
      {
        id: 'col_bazardoot',
        title: 'BazarDoot',
        links: [
          { id: 'lnk_about', label: 'About Us', type: 'internal', target: 'about', openInNewTab: false },
          { id: 'lnk_contact', label: 'Contact Us', type: 'internal', target: 'contact', openInNewTab: false },
        ],
      },
      {
        id: 'col_seller_policy',
        title: 'Seller Policy',
        links: [
          { id: 'lnk_sp_privacy', label: 'Privacy Policy', type: 'internal', target: 'privacy-policy', openInNewTab: false },
          { id: 'lnk_sp_return', label: 'Return Policy', type: 'internal', target: 'return-policy', openInNewTab: false },
          { id: 'lnk_sp_refund', label: 'Refund Policy', type: 'internal', target: 'refund-policy', openInNewTab: false },
        ],
      },
      {
        id: 'col_doot_policy',
        title: 'Doot Policy',
        links: [
          { id: 'lnk_dp_privacy', label: 'Privacy Policy', type: 'internal', target: 'privacy-policy', openInNewTab: false },
          { id: 'lnk_dp_return', label: 'Return Policy', type: 'internal', target: 'return-policy', openInNewTab: false },
        ],
      },
      {
        id: 'col_join_us',
        title: 'Join Us',
        links: [
          { id: 'lnk_join_seller', label: 'Apply as Seller', type: 'internal', target: 'contact', openInNewTab: false },
          { id: 'lnk_join_franchise', label: 'Apply as Franchise', type: 'internal', target: 'contact', openInNewTab: false },
        ],
      },
      {
        id: 'col_consumer_policy',
        title: 'Consumer Policy',
        links: [
          { id: 'lnk_cp_privacy', label: 'Privacy Policy', type: 'internal', target: 'privacy-policy', openInNewTab: false },
          { id: 'lnk_cp_return', label: 'Return Policy', type: 'internal', target: 'return-policy', openInNewTab: false },
          { id: 'lnk_cp_refund', label: 'Refund Policy', type: 'internal', target: 'refund-policy', openInNewTab: false },
        ],
      },
      {
        id: 'col_social_media',
        title: 'Social Media',
        links: [
          { id: 'lnk_fb', label: 'Facebook', type: 'external', target: 'https://facebook.com', openInNewTab: true },
          { id: 'lnk_x', label: 'X', type: 'external', target: 'https://x.com', openInNewTab: true },
          { id: 'lnk_ig', label: 'Instagram', type: 'external', target: 'https://instagram.com', openInNewTab: true },
        ],
      },
    ];

    await db.collection('sitesettings').updateOne(
      { _id: existing._id },
      { $set: { footerColumns } }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('sitesettings').updateMany({}, { $unset: { footerColumns: '' } });
  },
};
