module.exports = {
  /**
   * Run the migrations.
   * Initializes the `addresses` shipping address array on all existing users if missing.
   */
  async up(db) {
    await db.collection('users').updateMany(
      { addresses: { $exists: false } },
      { $set: { addresses: [] } }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    await db.collection('users').updateMany(
      {},
      { $unset: { addresses: '' } }
    );
  },
};
