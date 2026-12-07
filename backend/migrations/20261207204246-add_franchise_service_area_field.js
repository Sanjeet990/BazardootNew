module.exports = {
  /**
   * Run the migrations.
   * Initializes `franchiseServiceArea` and ensures sparse 2dsphere geospatial index exists.
   */
  async up(db, client) {
    await db.collection('users').updateMany(
      { franchiseServiceArea: { $exists: false } },
      {
        $set: {
          franchiseServiceArea: {
            name: '',
            searchLocation: '',
            center: { lat: null, lng: null },
            areaSqKm: 0,
            updatedAt: null,
          },
        },
      }
    );

    const existingIndexes = await db.collection('users').indexes();
    const hasGeoIndex = existingIndexes.some(
      (idx) => idx.key && idx.key['franchiseServiceArea.geometry'] === '2dsphere'
    );

    if (!hasGeoIndex) {
      await db.collection('users').createIndex(
        { 'franchiseServiceArea.geometry': '2dsphere' },
        { sparse: true }
      );
    }
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    const existingIndexes = await db.collection('users').indexes();
    for (const idx of existingIndexes) {
      if (idx.key && idx.key['franchiseServiceArea.geometry'] === '2dsphere' && idx.name) {
        try {
          await db.collection('users').dropIndex(idx.name);
        } catch (e) {
          // Ignore if already dropped
        }
      }
    }
    await db.collection('users').updateMany(
      {},
      { $unset: { franchiseServiceArea: '' } }
    );
  },
};
