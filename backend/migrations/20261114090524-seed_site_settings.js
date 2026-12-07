module.exports = {
  /**
   * Run the migration: Create sitesettings collection and seed initial contact details & about us
   * @param {import('mongodb').Db} db
   * @param {import('mongodb').MongoClient} client
   */
  async up(db) {
    const existing = await db.collection('sitesettings').findOne({});
    if (!existing) {
      await db.collection('sitesettings').insertOne({
        contactDetails: {
          phone: '+91 79030 03794',
          email: 'support@bazardoot.com',
          address: 'Bazardoot Headquarters, New Delhi, India',
          departments: [
            {
              id: 'dept_sales',
              name: 'Sales Team',
              phone: '+91 79030 03791',
              email: 'sales@bazardoot.com',
            },
            {
              id: 'dept_support',
              name: 'Customer Support',
              phone: '+91 79030 03792',
              email: 'support@bazardoot.com',
            },
            {
              id: 'dept_billing',
              name: 'Billing Team',
              phone: '+91 79030 03793',
              email: 'billing@bazardoot.com',
            },
          ],
        },
        aboutUs: {
          title: 'About Bazardoot Ecommerce',
          content:
            '<h2>Welcome to Bazardoot</h2><p>Bazardoot is an advanced, multi-tier ecommerce ecosystem designed to empower local merchants, state/district operational nodes, and everyday shoppers across India. Our goal is to connect community-level commerce with nationwide digital scale.</p>',
          updatedAt: new Date(),
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   * @param {import('mongodb').MongoClient} client
   */
  async down(db) {
    await db.collection('sitesettings').deleteMany({});
  },
};
