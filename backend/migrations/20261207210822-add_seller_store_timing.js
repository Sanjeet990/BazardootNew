module.exports = {
  /**
   * Run the migrations.
   * Initializes `sellerStoreAddress.storeTiming` on existing users where missing.
   */
  async up(db) {
    await db.collection('users').updateMany(
      { 'sellerStoreAddress.storeTiming': { $exists: false } },
      {
        $set: {
          'sellerStoreAddress.storeTiming': {
            is24Hours: false,
            openTime: '',
            closeTime: '',
          },
        },
      }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    await db.collection('users').updateMany(
      {},
      { $unset: { 'sellerStoreAddress.storeTiming': '' } }
    );
  },
};
