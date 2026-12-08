module.exports = {
  /**
   * Run the migration: Create the `coupons` collection for promotion coupons
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'coupons' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('coupons');
    }
    await db.collection('coupons').createIndex({ code: 1 }, { unique: true });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('coupons').drop().catch(() => {});
  },
};
