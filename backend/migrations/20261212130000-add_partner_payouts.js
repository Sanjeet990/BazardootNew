const MS_PER_DAY = 24 * 60 * 60 * 1000;

const keySignature = (keys) => JSON.stringify(Object.entries(keys));

/**
 * Creates an index only when an index with the same key pattern is missing.
 * MongoDB refuses to create a second index with an identical key pattern under a
 * different name (e.g. the `dedupeKey_1` index Mongoose may already have built).
 */
async function ensureIndex(collection, keys, options = {}) {
  const existing = await collection.indexes().catch(() => []);
  const signature = keySignature(keys);
  if (existing.some((index) => keySignature(index.key) === signature)) return;
  await collection.createIndex(keys, options);
}

function computeEligibleAt(order) {
  if (!order || !order.deliveredAt) return null;
  const items = Array.isArray(order.items) ? order.items : [];
  const returnableItems = items.filter(
    (item) => item.isReturnable !== false && Number(item.returnWindowDays || 0) > 0
  );
  const maxReturnWindow = returnableItems.length
    ? Math.max(...returnableItems.map((item) => Number(item.returnWindowDays) || 0))
    : 0;
  return new Date(new Date(order.deliveredAt).getTime() + (maxReturnWindow + 3) * MS_PER_DAY);
}

module.exports = {
  /**
   * Partner payout infrastructure:
   *  - extend `paymententries` with the partner payout lifecycle + indexes
   *  - create the append-only `payoutauditlogs` collection
   *  - create the cluster-safe `schedulerlocks` collection
   *  - backfill `deliveryPartnerId` / `payoutEligibleAt` / `payoutsReleasedAt`
   *    on existing orders so the midnight sweep can pick them up safely
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    // 1. paymententries -----------------------------------------------------
    const entryCollections = await db.listCollections({ name: 'paymententries' }).toArray();
    if (entryCollections.length === 0) {
      await db.createCollection('paymententries');
    }
    const entries = db.collection('paymententries');

    await entries.updateMany(
      { entryType: { $exists: false } },
      { $set: { entryType: 'refund', payeeRole: 'customer' } }
    );

    await ensureIndex(entries, { direction: 1, status: 1, createdAt: -1 });
    await ensureIndex(entries, { payeeRole: 1, userId: 1, status: 1, createdAt: -1 });
    await ensureIndex(entries, { entryType: 1, status: 1 });
    await ensureIndex(entries, { orderId: 1, payeeRole: 1 });
    await ensureIndex(entries, { dedupeKey: 1 }, { unique: true, sparse: true });

    // 2. payoutauditlogs ----------------------------------------------------
    const auditCollections = await db.listCollections({ name: 'payoutauditlogs' }).toArray();
    if (auditCollections.length === 0) {
      await db.createCollection('payoutauditlogs');
    }
    const audit = db.collection('payoutauditlogs');
    await ensureIndex(audit, { createdAt: -1 });
    await ensureIndex(audit, { payeeRole: 1, createdAt: -1 });
    await ensureIndex(audit, { action: 1, createdAt: -1 });
    await ensureIndex(audit, { entryId: 1 });
    await ensureIndex(audit, { orderId: 1 });

    // 3. schedulerlocks -----------------------------------------------------
    const lockCollections = await db.listCollections({ name: 'schedulerlocks' }).toArray();
    if (lockCollections.length === 0) {
      await db.createCollection('schedulerlocks');
    }
    const locks = db.collection('schedulerlocks');
    await ensureIndex(locks, { key: 1 }, { unique: true });

    // 4. orders backfill ----------------------------------------------------
    const orders = db.collection('orders');
    await orders.updateMany(
      { deliveryPartnerId: { $exists: false } },
      { $set: { deliveryPartnerId: null, deliveryPartnerName: '' } }
    );
    await orders.updateMany(
      { payoutsReleasedAt: { $exists: false } },
      { $set: { payoutsReleasedAt: null } }
    );

    const deliveredOrders = await orders
      .find(
        { orderStatus: 'delivered', deliveredAt: { $ne: null }, payoutEligibleAt: { $exists: false } },
        { projection: { items: 1, deliveredAt: 1 } }
      )
      .toArray();

    const operations = [];
    for (const order of deliveredOrders) {
      const eligibleAt = computeEligibleAt(order);
      if (!eligibleAt) continue;
      operations.push({
        updateOne: {
          filter: { _id: order._id, payoutEligibleAt: { $exists: false } },
          update: { $set: { payoutEligibleAt: eligibleAt } },
        },
      });
    }
    if (operations.length > 0) {
      await orders.bulkWrite(operations, { ordered: false });
    }

    await ensureIndex(orders, { payoutEligibleAt: 1, payoutsReleasedAt: 1, orderStatus: 1 });
  },

  /**
   * Revert the migration. Payout entries are preserved (they are financial
   * records); only the auxiliary collections and new indexes are removed.
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('payoutauditlogs').drop().catch(() => {});
    await db.collection('schedulerlocks').drop().catch(() => {});
    await db
      .collection('orders')
      .dropIndex({ payoutEligibleAt: 1, payoutsReleasedAt: 1, orderStatus: 1 })
      .catch(() => {});
  },
};
