/**
 * Adds `ownerId` index to mediaassets.
 *
 * `ownerId` links a media asset to a seller when an admin uploads on behalf of
 * that seller. Sellers can SEE (read/download/list) these assets but cannot
 * manage (edit/delete/enhance) them.
 */
async function ensureIndex(collection, keys, options = {}) {
  const existing = await collection.indexes().catch(() => []);
  const signature = JSON.stringify(Object.entries(keys));
  if (existing.some((index) => JSON.stringify(Object.entries(index.key)) === signature)) return;
  await collection.createIndex(keys, options);
}

module.exports = {
  async up(db) {
    const names = await db.listCollections({}, { nameOnly: true }).toArray();
    if (!names.some((c) => c.name === 'mediaassets')) return;
    const col = db.collection('mediaassets');
    await ensureIndex(col, { ownerId: 1, createdAt: -1 });
  },

  async down(db) {
    const names = await db.listCollections({}, { nameOnly: true }).toArray();
    if (!names.some((c) => c.name === 'mediaassets')) return;
    const col = db.collection('mediaassets');
    await col.dropIndex({ ownerId: 1, createdAt: -1 }).catch(() => {});
  },
};
