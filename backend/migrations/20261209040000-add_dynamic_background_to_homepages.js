module.exports = {
  /**
   * Add dynamicBackground field to homepages (default empty string).
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const col = db.collection('homepages');
    await col.updateMany(
      { dynamicBackground: { $exists: false } },
      { $set: { dynamicBackground: '' } }
    );
  },

  /**
   * Remove dynamicBackground field from homepages.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    const col = db.collection('homepages');
    await col.updateMany(
      { dynamicBackground: { $exists: true } },
      { $unset: { dynamicBackground: '' } }
    );
  },
};
