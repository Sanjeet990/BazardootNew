module.exports = {
  /**
   * Adds the selectable provider to the Text AI configuration so admins can
   * choose between any OpenAI-compatible gateway and a native Ollama server.
   *
   * Existing installations keep working unchanged: the new field defaults to
   * `openai` (their current base URL + key based setup).
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async up(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);
    if (!names.includes('aiconfigs')) return;

    await db.collection('aiconfigs').updateMany(
      {
        $or: [
          { 'text.provider': { $exists: false } },
          { 'text.provider': null },
          { 'text.provider': '' },
        ],
      },
      { $set: { 'text.provider': 'openai' } }
    );

    // New configurations created after this migration also get the field.
    await db.collection('aiconfigs').updateOne(
      { key: 'default', 'text.provider': { $exists: false } },
      { $set: { 'text.provider': 'openai' } }
    );
  },

  /**
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async down(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);
    if (!names.includes('aiconfigs')) return;

    await db.collection('aiconfigs').updateMany({}, { $unset: { 'text.provider': '' } });
  },
};
