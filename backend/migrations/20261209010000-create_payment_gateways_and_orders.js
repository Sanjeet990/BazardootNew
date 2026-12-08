module.exports = {
  /**
   * Run the migration:
   * - Create `paymentgatewayconfigs` and `orders` collections with indexes
   * - Seed default enabled `cod` gateway config and disabled `cashfree` config
   * - Ensure products have standard default weight/dimensions and sellerShippingContribution
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const now = new Date();

    const pgCols = await db.listCollections({ name: 'paymentgatewayconfigs' }).toArray();
    if (pgCols.length === 0) {
      await db.createCollection('paymentgatewayconfigs');
    }
    const pgCol = db.collection('paymentgatewayconfigs');
    await pgCol.createIndex({ gatewayId: 1 }, { unique: true });

    await pgCol.updateOne(
      { gatewayId: 'cod' },
      {
        $setOnInsert: {
          gatewayId: 'cod',
          isEnabled: true,
          config: { maxOrderAmount: 0 },
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    await pgCol.updateOne(
      { gatewayId: 'cashfree' },
      {
        $setOnInsert: {
          gatewayId: 'cashfree',
          isEnabled: false,
          config: { clientId: '', clientSecret: '', returnUrl: '' },
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    const orderCols = await db.listCollections({ name: 'orders' }).toArray();
    if (orderCols.length === 0) {
      await db.createCollection('orders');
    }
    const ordersCol = db.collection('orders');
    await Promise.all([
      ordersCol.createIndex({ orderNumber: 1 }, { unique: true }),
      ordersCol.createIndex({ userId: 1, createdAt: -1 }),
      ordersCol.createIndex({ sellerId: 1, createdAt: -1 }),
      ordersCol.createIndex({ orderStatus: 1, paymentStatus: 1 }),
    ]);

    // Backfill standard weight/dimensions and sellerShippingContribution on existing products
    await db.collection('products').updateMany(
      { weight: { $exists: false } },
      {
        $set: {
          weight: 500,
          weightUnit: 'g',
          length: 15,
          width: 12,
          height: 8,
        },
      }
    );
    await db.collection('products').updateMany(
      { sellerShippingContribution: { $exists: false } },
      [
        {
          $set: {
            sellerShippingContribution: { $ifNull: ['$shippingCharge', 0] },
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
    await db.collection('orders').drop().catch(() => {});
    await db.collection('paymentgatewayconfigs').drop().catch(() => {});
  },
};
