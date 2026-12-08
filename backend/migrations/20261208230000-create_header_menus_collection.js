module.exports = {
  /**
   * Run the migration: Create the `header_menus` collection for dynamic role/location-based header menus.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existing = await db.listCollections({ name: 'header_menus' }).toArray();
    if (existing.length === 0) {
      await db.createCollection('header_menus');
    }

    const headerMenus = db.collection('header_menus');
    await headerMenus.createIndex({ scope: 1, state: 1, district: 1 }, { name: 'scope_state_district_1' });
    await headerMenus.createIndex({ createdBy: 1, updatedAt: -1 }, { name: 'createdBy_updatedAt_-1' });
    await headerMenus.createIndex({ status: 1, updatedAt: -1 }, { name: 'status_updatedAt_-1' });
    await headerMenus.createIndex(
      { isActive: 1, publishedAt: -1, scope: 1, state: 1, district: 1 },
      { name: 'storefront_lookup_1' }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const existing = await db.listCollections({ name: 'header_menus' }).toArray();
    if (existing.length > 0) {
      await db.collection('header_menus').drop();
    }
  },
};
