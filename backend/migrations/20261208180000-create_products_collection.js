module.exports = {
  /**
   * Run the migration: Create the `products` collection and indexes
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'products' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('products');
    }

    const col = db.collection('products');
    await Promise.all([
      col.createIndex({ slug: 1 }, { unique: true }),
      col.createIndex({ sellerId: 1, createdAt: -1 }),
      col.createIndex({ sellerState: 1 }),
      col.createIndex({ sellerDistrict: 1 }),
      col.createIndex({ categoryId: 1 }),
      col.createIndex({ isApproved: 1, isActive: 1 }),
      col.createIndex({ sku: 1 }),
      col.createIndex({ name: 1 }),
    ]);
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('products').drop().catch(() => {});
  },
};
