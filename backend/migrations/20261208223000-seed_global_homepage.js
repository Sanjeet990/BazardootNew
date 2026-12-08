module.exports = {
  /**
   * Run the migration: Seed the default Global Homepage with widgets populated from existing catalog data.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const homepages = db.collection('homepages');
    const existingGlobal = await homepages.findOne({ scope: 'global' });
    if (existingGlobal) {
      return;
    }

    const adminUser =
      (await db.collection('users').findOne({ email: 'sanjeet@admin.com' })) ||
      (await db.collection('users').findOne({ roles: 'super_admin' }));

    const creatorId = adminUser ? adminUser._id : null;

    const categories = await db
      .collection('categories')
      .find({ isActive: true })
      .sort({ createdAt: 1 })
      .limit(8)
      .toArray();

    const products = await db
      .collection('products')
      .find({ isActive: true, isApproved: true })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();

    const mediaAssets = await db
      .collection('media_assets')
      .find({})
      .sort({ createdAt: -1 })
      .limit(2)
      .toArray();

    const widgets = [
      {
        id: 'w_seed_heading',
        type: 'text',
        config: {
          text: 'Shop Smarter, Delivered Faster — Welcome to Bazardoot',
          fontSize: '26px',
          fontColor: '',
          cssClass: 'font-extrabold tracking-tight leading-snug pt-2',
          cssStyle: '',
        },
      },
    ];

    if (mediaAssets.length > 0) {
      const bannerAsset = mediaAssets[0];
      widgets.push({
        id: 'w_seed_banner',
        type: 'banner',
        config: {
          mediaId: bannerAsset._id.toString(),
          imageUrl: `/api/media/${bannerAsset._id.toString()}/file`,
          altText: bannerAsset.originalName || 'Bazardoot Featured Banner',
          linkUrl: '#categories',
        },
      });
    }

    if (categories.length > 0) {
      widgets.push({
        id: 'w_seed_categories',
        type: 'horizontal_list',
        config: {
          title: 'Shop by Category',
          entityType: 'category',
          itemIds: categories.map((c) => c._id.toString()),
          limit: 8,
        },
      });
    }

    if (products.length > 0) {
      widgets.push({
        id: 'w_seed_products',
        type: 'vertical_list',
        config: {
          title: 'Explore Products',
          entityType: 'product',
          itemIds: products.map((p) => p._id.toString()),
          limit: 10,
        },
      });
    }

    widgets.push({
      id: 'w_seed_browse_link',
      type: 'hyperlink',
      config: {
        text: 'Browse All Products & Categories →',
        url: '#categories',
        openInNewTab: false,
        cssClass:
          'inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors',
        cssStyle: '',
      },
    });

    const now = new Date();
    await homepages.insertOne({
      title: 'Global Storefront Homepage',
      scope: 'global',
      state: '',
      district: '',
      isActive: true,
      status: 'approved',
      reviewNote: 'Initial seeded global homepage.',
      reviewedBy: creatorId,
      reviewedAt: now,
      createdBy: creatorId,
      updatedBy: creatorId,
      creatorRole: 'super_admin',
      draftWidgets: widgets,
      publishedWidgets: widgets,
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('homepages').deleteOne({
      scope: 'global',
      title: 'Global Storefront Homepage',
    });
  },
};
