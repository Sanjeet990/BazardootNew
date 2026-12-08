const now = new Date();

/**
 * Standard Indian GST rate slabs. `rate` is the percentage value.
 * All seeded slabs are marked isSystem so they remain recognisable,
 * but every slab is editable/deletable from the admin panel.
 */
const INDIAN_GST_SLABS = [
  { label: 'GST 0% (Exempt)', rate: 0, description: 'Nil-rated / exempt supplies.' },
  { label: 'GST 0.25%', rate: 0.25, description: 'Special rate slab for notified goods.' },
  { label: 'GST 1%', rate: 1, description: 'Special rate slab for notified goods.' },
  { label: 'GST 1.5%', rate: 1.5, description: 'Special rate slab for notified goods.' },
  { label: 'GST 3%', rate: 3, description: 'Special rate slab for notified goods and services.' },
  { label: 'GST 5%', rate: 5, description: 'Lower rate slab for essential and everyday goods.' },
  { label: 'GST 12%', rate: 12, description: 'Standard lower rate slab.' },
  { label: 'GST 18%', rate: 18, description: 'Standard rate slab.' },
  { label: 'GST 28%', rate: 28, description: 'Highest rate slab for luxury and sin goods.' },
];

module.exports = {
  /**
   * Run the migration: create the `gstslabs` collection and seed Indian GST rates.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'gstslabs' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('gstslabs');
    }

    await db.collection('gstslabs').createIndex({ rate: 1 }, { unique: true });
    await db.collection('gstslabs').createIndex({ label: 1 }, { unique: true });

    for (const slab of INDIAN_GST_SLABS) {
      await db.collection('gstslabs').updateOne(
        { rate: slab.rate },
        {
          $setOnInsert: {
            ...slab,
            isActive: true,
            isSystem: true,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    }
  },

  /**
   * Revert the migration: remove only the seeded slabs.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('gstslabs').deleteMany({
      rate: { $in: INDIAN_GST_SLABS.map((slab) => slab.rate) },
    });
    await db.collection('gstslabs').drop().catch(() => {});
  },
};
