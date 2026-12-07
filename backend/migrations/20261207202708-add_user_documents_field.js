module.exports = {
  /**
   * Run the migrations.
   * Adds the `documents` array field to all existing users if missing.
   */
  async up(db, client) {
    await db.collection('users').updateMany(
      { documents: { $exists: false } },
      { $set: { documents: [] } }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    await db.collection('users').updateMany(
      {},
      { $unset: { documents: '' } }
    );
  },
};
