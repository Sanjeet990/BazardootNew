module.exports = {
  /**
   * Adds explicit product approval workflow fields.
   *
   * - approvalStatus: 'pending' | 'approved' | 'rejected' (source of truth for workflow)
   * - rejectionReason/rejectedBy/rejectedAt: populated when a product is rejected
   * - appealReason/appealedAt/appealedBy: populated when seller appeals a rejection
   *
   * Backfill:
   * - isApproved === true  -> approvalStatus='approved'
   * - otherwise            -> approvalStatus='pending' (legacy unapproved = pending request)
   * isApproved is kept in sync for storefront/backward compatibility.
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async up(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);
    if (!names.includes('products')) return;

    const col = db.collection('products');

    // Approved products
    await col.updateMany(
      { isApproved: true },
      {
        $set: { approvalStatus: 'approved' },
        $setOnInsert: {},
      }
    );

    // Legacy unapproved products are treated as pending requests (not rejected)
    await col.updateMany(
      { $or: [{ isApproved: false }, { isApproved: { $exists: false } }, { isApproved: null }] },
      {
        $set: { approvalStatus: 'pending' },
      }
    );

    // Ensure new fields exist (non-destructive)
    await col.updateMany(
      { rejectionReason: { $exists: false } },
      { $set: { rejectionReason: '' } }
    );
    await col.updateMany(
      { rejectedBy: { $exists: false } },
      { $set: { rejectedBy: null } }
    );
    await col.updateMany(
      { rejectedAt: { $exists: false } },
      { $set: { rejectedAt: null } }
    );
    await col.updateMany(
      { appealReason: { $exists: false } },
      { $set: { appealReason: '' } }
    );
    await col.updateMany(
      { appealedAt: { $exists: false } },
      { $set: { appealedAt: null } }
    );
    await col.updateMany(
      { appealedBy: { $exists: false } },
      { $set: { appealedBy: null } }
    );

    // Helpful indexes (idempotent)
    try { await col.createIndex({ approvalStatus: 1 }); } catch (e) { /* ignore */ }
  },

  /**
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async down(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);
    if (!names.includes('products')) return;

    const col = db.collection('products');
    await col.updateMany(
      {},
      {
        $unset: {
          approvalStatus: '',
          rejectionReason: '',
          rejectedBy: '',
          rejectedAt: '',
          appealReason: '',
          appealedAt: '',
          appealedBy: '',
        },
      }
    );
    try { await col.dropIndex('approvalStatus_1'); } catch (e) { /* ignore */ }
  },
};
