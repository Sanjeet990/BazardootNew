module.exports = {
  /**
   * Backfill isAiGenerated on existing productreviews documents.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    await db.collection('productreviews').updateMany(
      { isAiGenerated: { $exists: false } },
      { $set: { isAiGenerated: false } }
    );
  },

  /**
   * Revert the migration.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('productreviews').updateMany(
      {},
      { $unset: { isAiGenerated: '' } }
    );
  },
};
