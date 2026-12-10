module.exports = {
  /**
   * Run the migration:
   * - Add `minOrderAmount` (default 0) on `sitesettings`
   * - Ensure `cod` in `paymentgatewayconfigs` has `minOrderAmount` (default 0)
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    await db.collection('sitesettings').updateMany(
      { minOrderAmount: { $exists: false } },
      { $set: { minOrderAmount: 0 } }
    );

    await db.collection('paymentgatewayconfigs').updateOne(
      { gatewayId: 'cod', 'config.minOrderAmount': { $exists: false } },
      { $set: { 'config.minOrderAmount': 0 } }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('sitesettings').updateMany({}, { $unset: { minOrderAmount: '' } });
    await db.collection('paymentgatewayconfigs').updateOne(
      { gatewayId: 'cod' },
      { $unset: { 'config.minOrderAmount': '' } }
    );
  },
};
