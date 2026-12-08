module.exports = {
  /**
   * Run the migration:
   * - Create `productreviews` collection and indexes
   * - Clean up deprecated weight/dimensions/dispatch/COD fields on `products`
   * - Seed sample approved & unapproved reviews for seeded products
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const now = new Date();
    const collections = await db.listCollections({ name: 'productreviews' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('productreviews');
    }

    const reviewsCol = db.collection('productreviews');
    await Promise.all([
      reviewsCol.createIndex({ productId: 1, isApproved: 1, createdAt: -1 }),
      reviewsCol.createIndex({ userId: 1 }),
      reviewsCol.createIndex({ isApproved: 1, createdAt: -1 }),
    ]);

    await db.collection('products').updateMany(
      {},
      {
        $unset: {
          weight: '',
          weightUnit: '',
          length: '',
          width: '',
          height: '',
          estimatedDispatchDays: '',
          isCodAvailable: '',
        },
      }
    );

    // Seed sample reviews if collection is empty
    const existingCount = await reviewsCol.countDocuments();
    if (existingCount === 0) {
      const products = await db.collection('products').find({}).limit(3).toArray();
      const user = await db.collection('users').findOne({});
      if (products.length > 0 && user) {
        const sampleReviews = [
          {
            productId: products[0]._id,
            userId: user._id,
            userName: user.name || 'Sanjeet Kumar',
            rating: 5,
            title: 'Fresh and great quality!',
            comment: 'Delivered on time and quality exceeded expectations. Will order again.',
            isApproved: true,
            approvedBy: user._id,
            approvedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          {
            productId: products[0]._id,
            userId: user._id,
            userName: 'Aarav Sharma',
            rating: 4,
            title: 'Good packaging',
            comment: 'Packaging was neat and clean. Value for money.',
            isApproved: false,
            approvedBy: null,
            approvedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ];
        if (products[1]) {
          sampleReviews.push({
            productId: products[1]._id,
            userId: user._id,
            userName: 'Priya Singh',
            rating: 5,
            title: 'Authentic product',
            comment: 'Very happy with the product quality and fast delivery.',
            isApproved: true,
            approvedBy: user._id,
            approvedAt: now,
            createdAt: now,
            updatedAt: now,
          });
        }
        await reviewsCol.insertMany(sampleReviews);
      }
    }
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('productreviews').drop().catch(() => {});
  },
};
