module.exports = {
  /**
   * Add replies and seller flag fields/indexes to productreviews collection.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const reviewsCol = db.collection('productreviews');

    await Promise.all([
      reviewsCol.createIndex({ isFlagged: 1, flaggedAt: -1 }),
      reviewsCol.createIndex({ 'replies.isApproved': 1 }),
    ]);

    await reviewsCol.updateMany(
      { replies: { $exists: false } },
      { $set: { replies: [] } }
    );

    await reviewsCol.updateMany(
      { isFlagged: { $exists: false } },
      {
        $set: {
          isFlagged: false,
          flaggedBy: null,
          flaggedAt: null,
          flagReason: '',
          flagResolvedBy: null,
          flagResolvedAt: null,
        },
      }
    );
  },

  /**
   * Revert the migration.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const reviewsCol = db.collection('productreviews');
    await reviewsCol.dropIndex('isFlagged_1_flaggedAt_-1').catch(() => {});
    await reviewsCol.dropIndex('replies.isApproved_1').catch(() => {});
    await reviewsCol.updateMany(
      {},
      {
        $unset: {
          replies: '',
          isFlagged: '',
          flaggedBy: '',
          flaggedAt: '',
          flagReason: '',
          flagResolvedBy: '',
          flagResolvedAt: '',
        },
      }
    );
  },
};
