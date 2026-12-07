module.exports = {
  /**
   * Run the migrations.
   * Initializes `sellerStoreAddress` and `franchiseOfficeAddress` (with separate `pincode` field)
   * on existing users and creates sparse indexes on both pincode fields.
   */
  async up(db) {
    const emptyOfficeAddress = {
      businessName: '',
      contactPhone: '',
      addressLine1: '',
      addressLine2: '',
      landmark: '',
      city: '',
      district: '',
      state: '',
      pincode: '',
      country: 'India',
      updatedAt: null,
      updatedBy: null,
    };

    await db.collection('users').updateMany(
      { sellerStoreAddress: { $exists: false } },
      { $set: { sellerStoreAddress: { ...emptyOfficeAddress } } }
    );

    await db.collection('users').updateMany(
      { franchiseOfficeAddress: { $exists: false } },
      { $set: { franchiseOfficeAddress: { ...emptyOfficeAddress } } }
    );

    const existingIndexes = await db.collection('users').indexes();

    const hasSellerPinIndex = existingIndexes.some(
      (idx) => idx.key && idx.key['sellerStoreAddress.pincode'] === 1
    );
    if (!hasSellerPinIndex) {
      await db.collection('users').createIndex(
        { 'sellerStoreAddress.pincode': 1 },
        { sparse: true }
      );
    }

    const hasFranchisePinIndex = existingIndexes.some(
      (idx) => idx.key && idx.key['franchiseOfficeAddress.pincode'] === 1
    );
    if (!hasFranchisePinIndex) {
      await db.collection('users').createIndex(
        { 'franchiseOfficeAddress.pincode': 1 },
        { sparse: true }
      );
    }
  },

  /**
   * Reverse the migrations.
   */
  async down(db) {
    const existingIndexes = await db.collection('users').indexes();
    for (const idx of existingIndexes) {
      if (
        idx.key &&
        (idx.key['sellerStoreAddress.pincode'] === 1 ||
          idx.key['franchiseOfficeAddress.pincode'] === 1) &&
        idx.name
      ) {
        try {
          await db.collection('users').dropIndex(idx.name);
        } catch (_err) {
          // Ignore if already dropped
        }
      }
    }

    await db.collection('users').updateMany(
      {},
      { $unset: { sellerStoreAddress: '', franchiseOfficeAddress: '' } }
    );
  },
};
