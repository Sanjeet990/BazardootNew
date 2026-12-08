module.exports = {
  /**
   * Run the migration: Seed the default catalog units for product measurements
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existingCount = await db.collection('units').countDocuments();
    if (existingCount > 0) return;

    const now = new Date();
    const units = [
      { unitName: 'Piece', symbol: 'pcs', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Kilogram', symbol: 'kg', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Gram', symbol: 'g', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Liter', symbol: 'l', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Milliliter', symbol: 'ml', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Box', symbol: 'box', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Dozen', symbol: 'dozen', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Set', symbol: 'set', isActive: true, createdAt: now, updatedAt: now },
      { unitName: 'Pack', symbol: 'pk', isActive: true, createdAt: now, updatedAt: now },
    ];

    await db.collection('units').insertMany(units);
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('units').deleteMany({
      unitName: { $in: ['Piece', 'Kilogram', 'Gram', 'Liter', 'Milliliter', 'Box', 'Dozen', 'Set', 'Pack'] },
    });
  },
};
