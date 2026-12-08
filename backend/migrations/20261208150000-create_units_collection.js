module.exports = {
  /**
   * Run the migration: Create the `units` collection for catalog unit management
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'units' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('units');
    }
    await db.collection('units').createIndex({ unitName: 1 }, { unique: true });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('units').drop().catch(() => {});
  },
};
