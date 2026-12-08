/**
 * Adds category-level monetisation fields:
 *  - platformCommission: fixed platform commission (INR) for the category
 *  - gstSlab: reference to the configured GST slab for the category
 */
module.exports = {
  /**
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    await db.collection('categories').updateMany(
      { platformCommission: { $exists: false } },
      { $set: { platformCommission: 0 } }
    );
    await db.collection('categories').updateMany(
      { gstSlab: { $exists: false } },
      { $set: { gstSlab: null } }
    );
  },

  /**
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('categories').updateMany(
      { platformCommission: { $exists: true } },
      { $unset: { platformCommission: '' } }
    );
    await db.collection('categories').updateMany(
      { gstSlab: { $exists: true } },
      { $unset: { gstSlab: '' } }
    );
  },
};
