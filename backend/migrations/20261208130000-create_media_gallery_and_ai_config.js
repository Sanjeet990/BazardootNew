module.exports = {
  /**
   * Creates the `mediaassets` (admin media gallery) and `aiconfigs`
   * (Image AI + Text AI configuration) collections, their indexes and the
   * singleton default AI configuration document.
   *
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async up(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);

    if (!names.includes('mediaassets')) {
      await db.createCollection('mediaassets');
    }
    if (!names.includes('aiconfigs')) {
      await db.createCollection('aiconfigs');
    }

    await db.collection('mediaassets').createIndex({ createdAt: -1 });
    await db.collection('mediaassets').createIndex({ tags: 1 });
    await db.collection('mediaassets').createIndex({ source: 1 });
    await db.collection('mediaassets').createIndex({ isAIEnhanced: 1 });

    await db.collection('aiconfigs').createIndex({ key: 1 }, { unique: true });

    await db.collection('aiconfigs').updateOne(
      { key: 'default' },
      {
        $setOnInsert: {
          key: 'default',
          image: {
            enabled: false,
            provider: 'gemini',
            apiKey: '',
            baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
            model: 'gemini-2.5-flash-image',
            requestHeaders: [],
            timeoutMs: 120000,
            defaultPrompt:
              'Enhance this product photograph. Keep the subject identical, improve lighting, sharpness, colour balance and background clarity.',
            updatedAt: null,
          },
          text: {
            enabled: false,
            baseUrl: 'https://api.openai.com/v1',
            apiKey: '',
            models: [],
            defaultModel: '',
            requestHeaders: [],
            timeoutMs: 60000,
            updatedAt: null,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
  },

  /**
   * @param db {import('mongodb').Db}
   * @returns {Promise<void>}
   */
  async down(db) {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = existing.map((c) => c.name);

    if (names.includes('mediaassets')) {
      await db.collection('mediaassets').drop();
    }
    if (names.includes('aiconfigs')) {
      await db.collection('aiconfigs').drop();
    }
  },
};
