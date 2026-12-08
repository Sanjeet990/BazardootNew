module.exports = {
  /**
   * Run the migration: Create the `offers` collection for promotion offers
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'offers' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('offers');
    }
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('offers').drop().catch(() => {});
  },
};
