module.exports = {
  /**
   * Run the migration: Initialize bankDetails array on existing user documents
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    await db.collection('users').updateMany(
      { bankDetails: { $exists: false } },
      { $set: { bankDetails: [] } }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('users').updateMany({}, { $unset: { bankDetails: '' } });
  },
};
