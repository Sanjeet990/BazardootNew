module.exports = {
  /**
   * Run the migration:
   * - Create `paymententries` collection with indexes for Admin To Pay / To Receive
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const cols = await db.listCollections({ name: 'paymententries' }).toArray();
    if (cols.length === 0) {
      await db.createCollection('paymententries');
    }
    const col = db.collection('paymententries');
    await col.createIndex({ direction: 1, status: 1, createdAt: -1 });
    await col.createIndex({ userId: 1 });
    await col.createIndex({ orderId: 1 });
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('paymententries').drop().catch(() => {});
  },
};
