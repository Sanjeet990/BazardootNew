module.exports = {
  /**
   * Run the migrations.
   * Initializes `gstNumber` on Seller & Franchise addresses and `fssaiLicenseNo` on Seller store address.
   */
  async up(db) {
    await db.collection('users').updateMany(
      { 'sellerStoreAddress.gstNumber': { $exists: false } },
      { $set: { 'sellerStoreAddress.gstNumber': '' } }
    );

    await db.collection('users').updateMany(
      { 'sellerStoreAddress.fssaiLicenseNo': { $exists: false } },
      { $set: { 'sellerStoreAddress.fssaiLicenseNo': '' } }
    );

    await db.collection('users').updateMany(
      { 'franchiseOfficeAddress.gstNumber': { $exists: false } },
      { $set: { 'franchiseOfficeAddress.gstNumber': '' } }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    await db.collection('users').updateMany(
      {},
      {
        $unset: {
          'sellerStoreAddress.gstNumber': '',
          'sellerStoreAddress.fssaiLicenseNo': '',
          'franchiseOfficeAddress.gstNumber': '',
        },
      }
    );
  },
};
