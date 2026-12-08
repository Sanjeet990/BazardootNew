module.exports = {
  /**
   * Run the migration:
   * - Create `orderreturns` collection and indexes
   * - Backfill `deliveredAt` on delivered orders
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const cols = await db.listCollections({ name: 'orderreturns' }).toArray();
    if (cols.length === 0) {
      await db.createCollection('orderreturns');
    }

    const retCol = db.collection('orderreturns');
    await Promise.all([
      retCol.createIndex({ returnNumber: 1 }, { unique: true }),
      retCol.createIndex({ orderId: 1, createdAt: -1 }),
      retCol.createIndex({ userId: 1, createdAt: -1 }),
      retCol.createIndex({ sellerId: 1, createdAt: -1 }),
      retCol.createIndex({ status: 1, createdAt: -1 }),
    ]);

    await db.collection('orders').updateMany(
      { orderStatus: 'delivered', deliveredAt: null },
      [{ $set: { deliveredAt: { $ifNull: ['$updatedAt', new Date()] } } }]
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('orderreturns').drop().catch(() => {});
  },
};
