module.exports = {
  /**
   * Run the migration: Create the `categories` collection for catalog category management
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'categories' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('categories');
    }
    await db.collection('categories').createIndex({ name: 1 }, { unique: true });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('categories').drop().catch(() => {});
  },
};
