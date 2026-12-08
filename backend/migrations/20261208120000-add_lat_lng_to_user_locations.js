module.exports = {
  /**
   * Run the migration: add exact latitude/longitude coordinates to
   * seller store addresses, franchise office addresses and saved
   * shipping addresses on existing user documents.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    await db.collection('users').updateMany(
      { sellerStoreAddress: { $exists: true, $ne: null } },
      {
        $set: {
          'sellerStoreAddress.latitude': null,
          'sellerStoreAddress.longitude': null,
        },
      }
    );

    await db.collection('users').updateMany(
      { franchiseOfficeAddress: { $exists: true, $ne: null } },
      {
        $set: {
          'franchiseOfficeAddress.latitude': null,
          'franchiseOfficeAddress.longitude': null,
        },
      }
    );

    await db.collection('users').updateMany(
      { 'addresses.0': { $exists: true } },
      {
        $set: {
          'addresses.$[addr].latitude': null,
          'addresses.$[addr].longitude': null,
        },
      },
      {
        arrayFilters: [{ 'addr.latitude': { $exists: false } }],
      }
    );
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('users').updateMany(
      {},
      {
        $unset: {
          'sellerStoreAddress.latitude': '',
          'sellerStoreAddress.longitude': '',
          'franchiseOfficeAddress.latitude': '',
          'franchiseOfficeAddress.longitude': '',
          'addresses.$[].latitude': '',
          'addresses.$[].longitude': '',
        },
      }
    );
  },
};
