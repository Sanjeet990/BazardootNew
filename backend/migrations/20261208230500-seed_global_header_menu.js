module.exports = {
  /**
   * Run the migration: Seed the default Global Header Menu.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const headerMenus = db.collection('header_menus');
    const existingGlobal = await headerMenus.findOne({ scope: 'global' });
    if (existingGlobal) {
      return;
    }

    const adminUser =
      (await db.collection('users').findOne({ email: 'sanjeet@admin.com' })) ||
      (await db.collection('users').findOne({ roles: 'super_admin' }));

    const creatorId = adminUser ? adminUser._id : null;

    const items = [
      {
        id: 'hm_seed_home',
        label: 'Home',
        type: 'internal',
        target: 'home',
        openInNewTab: false,
      },
      {
        id: 'hm_seed_categories',
        label: 'Categories',
        type: 'internal',
        target: 'categories',
        openInNewTab: false,
      },
      {
        id: 'hm_seed_about',
        label: 'About Us',
        type: 'internal',
        target: 'about',
        openInNewTab: false,
      },
      {
        id: 'hm_seed_contact',
        label: 'Contact',
        type: 'internal',
        target: 'contact',
        openInNewTab: false,
      },
    ];

    const now = new Date();
    await headerMenus.insertOne({
      title: 'Global Header Menu',
      scope: 'global',
      state: '',
      district: '',
      isActive: true,
      status: 'approved',
      reviewNote: 'Initial seeded global header menu.',
      reviewedBy: creatorId,
      reviewedAt: now,
      createdBy: creatorId,
      updatedBy: creatorId,
      creatorRole: 'super_admin',
      draftItems: items,
      publishedItems: items,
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
    await db.collection('header_menus').deleteOne({
      scope: 'global',
      title: 'Global Header Menu',
    });
  },
};
