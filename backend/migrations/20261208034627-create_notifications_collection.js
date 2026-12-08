module.exports = {
  /**
   * Run the migrations.
   * Creates the `notifications` collection and its query indexes.
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'notifications' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('notifications');
    }

    await db.collection('notifications').createIndex({ recipient: 1, isRead: 1, createdAt: -1 });
    await db.collection('notifications').createIndex({ recipient: 1, createdAt: -1 });
    await db.collection('notifications').createIndex({ entityType: 1, entityId: 1 });
  },

  /**
   * Reverse the migrations.
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async down(db) {
    const collections = await db.listCollections({ name: 'notifications' }).toArray();
    if (collections.length > 0) {
      await db.collection('notifications').drop();
    }
  },
};
