module.exports = {
  /**
   * Run the migrations.
   * Creates the `tickets` collection and its indexes for the support ticketing system.
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'tickets' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('tickets');
    }

    await db.collection('tickets').createIndex({ ticketNumber: 1 }, { unique: true });
    await db.collection('tickets').createIndex({ createdBy: 1, createdAt: -1 });
    await db.collection('tickets').createIndex({ assignedTo: 1, status: 1 });
    await db.collection('tickets').createIndex({ status: 1, priority: 1, updatedAt: -1 });
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    const collections = await db.listCollections({ name: 'tickets' }).toArray();
    if (collections.length > 0) {
      await db.collection('tickets').drop();
    }
  },
};
