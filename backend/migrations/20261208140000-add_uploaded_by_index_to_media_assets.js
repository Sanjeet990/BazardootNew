module.exports = {
  /**
   * Adds a compound index backing owner-scoped media gallery queries
   * (managers query all uploads, regular users query by `uploadedBy`).
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async up(db) {
    await db.collection('mediaassets').createIndex({ uploadedBy: 1, createdAt: -1 });
  },

  /**
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async down(db) {
    try {
      await db.collection('mediaassets').dropIndex({ uploadedBy: 1, createdAt: -1 });
    } catch (error) {
      // Ignore: index may not exist yet when reverting.
    }
  },
};
