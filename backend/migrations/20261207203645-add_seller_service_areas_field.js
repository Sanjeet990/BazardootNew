module.exports = {
  /**
   * Run the migrations.
   * Initializes `sellerServiceAreas` on all existing users if missing.
   */
  async up(db, client) {
    await db.collection('users').updateMany(
      { sellerServiceAreas: { $exists: false } },
      {
        $set: {
          sellerServiceAreas: {
            isAllIndia: false,
            states: [],
            districts: [],
            pincodes: [],
          },
        },
      }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    await db.collection('users').updateMany(
      {},
      { $unset: { sellerServiceAreas: '' } }
    );
  },
};
