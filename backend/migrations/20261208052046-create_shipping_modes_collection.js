module.exports = {
  /**
   * Run the migration: Create shippingmodes collection and seed the 5 shipping modes
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const existingCount = await db.collection('shippingmodes').countDocuments();
    if (existingCount > 0) return;

    const now = new Date();
    const modes = [
      {
        shippingName: 'Instant Shipping',
        shippingTime: '15 Minutes',
        deliveryTime: 'With in 59 Minutes',
        isInstantShipping: true,
        isFreeShipping: false,
        scope: 'Same Pin',
        isActive: true,
        pricingRules: [
          { minWeight: 0, maxWeight: 500, length: 10, width: 10, height: 10, minPrice: 99, maxPrice: 999, shippingCharge: 70, courierShippingCharge: 60 },
          { minWeight: 501, maxWeight: 1000, length: 15, width: 15, height: 15, minPrice: 1000, maxPrice: 2999, shippingCharge: 70, courierShippingCharge: 60 },
          { minWeight: 1001, maxWeight: 3000, length: 20, width: 20, height: 20, minPrice: 3000, maxPrice: 6999, shippingCharge: 70, courierShippingCharge: 60 },
          { minWeight: 3001, maxWeight: 5000, length: 25, width: 25, height: 25, minPrice: 7000, maxPrice: 14999, shippingCharge: 70, courierShippingCharge: 60 },
          { minWeight: 5001, maxWeight: 10000, length: 30, width: 30, height: 30, minPrice: 15000, maxPrice: 100000, shippingCharge: 270, courierShippingCharge: 260 },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        shippingName: 'Economy Shipping',
        shippingTime: '1 Day',
        deliveryTime: 'With in 7 Days',
        isInstantShipping: false,
        isFreeShipping: true,
        scope: 'All India',
        isActive: true,
        pricingRules: [
          { minWeight: 0, maxWeight: 500, length: 10, width: 10, height: 10, minPrice: 99, maxPrice: 999, shippingCharge: 160, courierShippingCharge: 120 },
          { minWeight: 501, maxWeight: 1000, length: 15, width: 15, height: 15, minPrice: 1000, maxPrice: 2999, shippingCharge: 180, courierShippingCharge: 160 },
          { minWeight: 1001, maxWeight: 3000, length: 20, width: 20, height: 20, minPrice: 3000, maxPrice: 6999, shippingCharge: 250, courierShippingCharge: 210 },
          { minWeight: 3001, maxWeight: 5000, length: 25, width: 25, height: 25, minPrice: 7000, maxPrice: 14999, shippingCharge: 340, courierShippingCharge: 300 },
          { minWeight: 5001, maxWeight: 10000, length: 30, width: 30, height: 30, minPrice: 15000, maxPrice: 100000, shippingCharge: 520, courierShippingCharge: 470 },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        shippingName: 'Sun Shipping',
        shippingTime: '1 Hours',
        deliveryTime: 'With in 6 Hours',
        isInstantShipping: false,
        isFreeShipping: true,
        scope: 'Same Pin',
        isActive: true,
        pricingRules: [
          { minWeight: 0, maxWeight: 500, length: 10, width: 10, height: 10, minPrice: 99, maxPrice: 999, shippingCharge: 60, courierShippingCharge: 50 },
          { minWeight: 501, maxWeight: 1000, length: 15, width: 15, height: 15, minPrice: 1000, maxPrice: 2999, shippingCharge: 60, courierShippingCharge: 50 },
          { minWeight: 1001, maxWeight: 3000, length: 20, width: 20, height: 20, minPrice: 3000, maxPrice: 6999, shippingCharge: 60, courierShippingCharge: 50 },
          { minWeight: 3001, maxWeight: 5000, length: 25, width: 25, height: 25, minPrice: 7000, maxPrice: 14999, shippingCharge: 60, courierShippingCharge: 50 },
          { minWeight: 5001, maxWeight: 10000, length: 30, width: 30, height: 30, minPrice: 15000, maxPrice: 100000, shippingCharge: 250, courierShippingCharge: 240 },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        shippingName: 'Express Shipping',
        shippingTime: '4hours',
        deliveryTime: 'With in 3-4 days',
        isInstantShipping: false,
        isFreeShipping: true,
        scope: 'Same State',
        isActive: true,
        pricingRules: [
          { minWeight: 0, maxWeight: 500, length: 10, width: 10, height: 10, minPrice: 99, maxPrice: 999, shippingCharge: 120, courierShippingCharge: 110 },
          { minWeight: 501, maxWeight: 1000, length: 15, width: 15, height: 15, minPrice: 1000, maxPrice: 2999, shippingCharge: 140, courierShippingCharge: 120 },
          { minWeight: 1001, maxWeight: 3000, length: 20, width: 20, height: 20, minPrice: 3000, maxPrice: 6999, shippingCharge: 210, courierShippingCharge: 180 },
          { minWeight: 3001, maxWeight: 5000, length: 25, width: 25, height: 25, minPrice: 7000, maxPrice: 14999, shippingCharge: 280, courierShippingCharge: 250 },
          { minWeight: 5001, maxWeight: 10000, length: 30, width: 30, height: 30, minPrice: 15000, maxPrice: 100000, shippingCharge: 410, courierShippingCharge: 380 },
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        shippingName: 'Star shipping',
        shippingTime: '2 Hour',
        deliveryTime: 'With in 24 Hours',
        isInstantShipping: false,
        isFreeShipping: true,
        scope: 'Same District',
        isActive: true,
        pricingRules: [
          { minWeight: 0, maxWeight: 500, length: 10, width: 10, height: 10, minPrice: 99, maxPrice: 999, shippingCharge: 100, courierShippingCharge: 80 },
          { minWeight: 501, maxWeight: 1000, length: 15, width: 15, height: 15, minPrice: 1000, maxPrice: 2999, shippingCharge: 130, courierShippingCharge: 100 },
          { minWeight: 1001, maxWeight: 3000, length: 20, width: 20, height: 20, minPrice: 3000, maxPrice: 6999, shippingCharge: 180, courierShippingCharge: 150 },
          { minWeight: 3001, maxWeight: 5000, length: 25, width: 25, height: 25, minPrice: 7000, maxPrice: 14999, shippingCharge: 230, courierShippingCharge: 200 },
          { minWeight: 5001, maxWeight: 10000, length: 30, width: 30, height: 30, minPrice: 15000, maxPrice: 100000, shippingCharge: 340, courierShippingCharge: 300 },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ];

    await db.collection('shippingmodes').insertMany(modes);
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('shippingmodes').drop().catch(() => {});
  },
};
