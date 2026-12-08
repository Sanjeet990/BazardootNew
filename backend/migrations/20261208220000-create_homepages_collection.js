module.exports = {
  /**
   * Run the migration: Create the `homepages` collection for dynamic role/location-based homepages.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existing = await db.listCollections({ name: 'homepages' }).toArray();
    if (existing.length === 0) {
      await db.createCollection('homepages');
    }

    const homepages = db.collection('homepages');
    await homepages.createIndex({ scope: 1, state: 1, district: 1 }, { name: 'scope_state_district_1' });
    await homepages.createIndex({ createdBy: 1, updatedAt: -1 }, { name: 'createdBy_updatedAt_-1' });
    await homepages.createIndex({ status: 1, updatedAt: -1 }, { name: 'status_updatedAt_-1' });
    await homepages.createIndex(
      { isActive: 1, publishedAt: -1, scope: 1, state: 1, district: 1 },
      { name: 'storefront_lookup_1' }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const existing = await db.listCollections({ name: 'homepages' }).toArray();
    if (existing.length > 0) {
      await db.collection('homepages').drop();
    }
  },
};
