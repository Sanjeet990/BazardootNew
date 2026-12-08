module.exports = {
  /**
   * Run the migration:
   * - Add `franchiseId` index on `orders`
   * - Backfill `statusHistory` on existing orders
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const ordersCol = db.collection('orders');
    await ordersCol.createIndex({ franchiseId: 1, createdAt: -1 });

    await ordersCol.updateMany(
      { statusHistory: { $exists: false } },
      [
        {
          $set: {
            statusHistory: [
              {
                status: { $ifNull: ['$orderStatus', 'placed'] },
                note: 'Order placed',
                updatedBy: '$userId',
                updatedByRole: 'customer',
                updatedAt: { $ifNull: ['$createdAt', new Date()] },
              },
            ],
          },
        },
      ]
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('orders').updateMany({}, { $unset: { statusHistory: '', franchiseId: '', franchiseName: '' } });
  },
};
