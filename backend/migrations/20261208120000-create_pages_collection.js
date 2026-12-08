module.exports = {
  /**
   * Run the migration: Create the `pages` collection for dynamic site pages.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existing = await db.listCollections({ name: 'pages' }).toArray();
    if (existing.length === 0) {
      await db.createCollection('pages');
    }

    const pages = db.collection('pages');
    await pages.createIndex({ slug: 1 }, { unique: true, name: 'slug_1' });
    await pages.createIndex({ status: 1 }, { name: 'status_1' });
    await pages.createIndex({ updatedAt: -1 }, { name: 'updatedAt_-1' });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const existing = await db.listCollections({ name: 'pages' }).toArray();
    if (existing.length > 0) {
      await db.collection('pages').drop();
    }
  },
};
