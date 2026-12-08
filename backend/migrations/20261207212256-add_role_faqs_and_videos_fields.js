module.exports = {
  /**
   * Run the migrations.
   * Initializes `faqs` and `videos` arrays on all existing role documents.
   */
  async up(db) {
    await db.collection('roles').updateMany(
      { faqs: { $exists: false } },
      { $set: { faqs: [] } }
    );

    await db.collection('roles').updateMany(
      { videos: { $exists: false } },
      { $set: { videos: [] } }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    await db.collection('roles').updateMany(
      {},
      { $unset: { faqs: '', videos: '' } }
    );
  },
};
