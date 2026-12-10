module.exports = {
  /**
   * Run the migration:
   * - Add `walletBalance` (default 0) and `walletEnabled` (default null = inherit global) on `users`
   * - Add `walletEnabled` (default true) on `sitesettings`
   * - Create `wallettransactions` collection with indexes
   * - Seed `wallet` payment gateway config in `paymentgatewayconfigs`
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const now = new Date();

    await db.collection('users').updateMany(
      { walletBalance: { $exists: false } },
      { $set: { walletBalance: 0 } }
    );
    await db.collection('users').updateMany(
      { walletEnabled: { $exists: false } },
      { $set: { walletEnabled: null } }
    );

    await db.collection('sitesettings').updateMany(
      { walletEnabled: { $exists: false } },
      { $set: { walletEnabled: true } }
    );

    const wtCols = await db.listCollections({ name: 'wallettransactions' }).toArray();
    if (wtCols.length === 0) {
      await db.createCollection('wallettransactions');
    }
    const wtCol = db.collection('wallettransactions');
    await wtCol.createIndex({ userId: 1, createdAt: -1 });
    await wtCol.createIndex({ paymentGatewayOrderId: 1 });

    await db.collection('paymentgatewayconfigs').updateOne(
      { gatewayId: 'wallet' },
      {
        $setOnInsert: {
          gatewayId: 'wallet',
          isEnabled: true,
          config: {},
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('paymentgatewayconfigs').deleteOne({ gatewayId: 'wallet' });
    await db.collection('wallettransactions').drop().catch(() => {});
    await db.collection('sitesettings').updateMany({}, { $unset: { walletEnabled: '' } });
    await db.collection('users').updateMany({}, { $unset: { walletBalance: '', walletEnabled: '' } });
  },
};
