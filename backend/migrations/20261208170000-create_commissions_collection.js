const now = new Date();

const DEFAULT_COMMISSIONS = [
  {
    role: 'seller',
    commissionType: 'flat',
    amount: 0,
    description: 'Default platform commission charged from sellers (merchants) per order.',
    isActive: true,
  },
  {
    role: 'franchise',
    commissionType: 'flat',
    amount: 0,
    description: 'Default platform commission charged from franchise partners per order.',
    isActive: true,
  },
  {
    role: 'delivery_partner',
    commissionType: 'flat',
    amount: 0,
    description: 'Default platform commission charged from delivery partners (doots) per delivery.',
    isActive: true,
  },
];

module.exports = {
  /**
   * Run the migration: create the `commissions` collection and seed one
   * editable configuration for each partner role.
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const collections = await db.listCollections({ name: 'commissions' }).toArray();
    if (collections.length === 0) {
      await db.createCollection('commissions');
    }

    await db.collection('commissions').createIndex({ role: 1 }, { unique: true });

    for (const config of DEFAULT_COMMISSIONS) {
      await db.collection('commissions').updateOne(
        { role: config.role },
        { $setOnInsert: { ...config, createdAt: now, updatedAt: now } },
        { upsert: true }
      );
    }
  },

  /**
   * Revert the migration.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('commissions').deleteMany({
      role: { $in: DEFAULT_COMMISSIONS.map((config) => config.role) },
    });
    await db.collection('commissions').drop().catch(() => {});
  },
};
