const bcrypt = require('bcryptjs');

module.exports = {
  /**
   * Run the migration:
   * - Add `isQuickProduct` index & remove deprecated `couponIds` / `shippingModeIds`
   * - Seed a Seller, Categories, and Products (with and without variants)
   * @param {import('mongodb').Db} db
   */
  async up(db) {
    const now = new Date();
    const productsCol = db.collection('products');
    const usersCol = db.collection('users');
    const categoriesCol = db.collection('categories');
    const gstCol = db.collection('gstslabs');
    const unitsCol = db.collection('units');

    // 1. Update products collection schema/indexes
    await productsCol.createIndex({ isQuickProduct: 1 });
    await productsCol.updateMany({}, { $unset: { couponIds: '', shippingModeIds: '' } });

    // 2. Seed Seller (if not already present)
    const sellerEmail = 'seller.patna@bazardoot.com';
    let seller = await usersCol.findOne({ email: sellerEmail });
    if (!seller) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('12345', salt);
      const insertRes = await usersCol.insertOne({
        name: 'Patna Fresh Mart',
        email: sellerEmail,
        mobile: '9876543210',
        password: hashedPassword,
        roles: ['customer', 'seller'],
        assignedRoles: [
          {
            role: 'seller',
            department: 'Marketplace',
            jurisdiction: { state: 'Bihar', district: 'Patna' },
            isActive: true,
          },
        ],
        sellerServiceAreas: {
          isAllIndia: false,
          states: ['Bihar'],
          districts: [{ state: 'Bihar', district: 'Patna' }],
          pincodes: ['800001', '800002', '800003', '800013'],
        },
        sellerStoreAddress: {
          businessName: 'Patna Fresh Mart',
          gstNumber: '10AABCU9603R1ZM',
          contactPhone: '9876543210',
          addressLine1: 'Boring Road Crossing',
          addressLine2: 'Near Boring Canal Road',
          landmark: 'Alankar Place',
          city: 'Patna',
          district: 'Patna',
          state: 'Bihar',
          pincode: '800001',
          latitude: 25.6127,
          longitude: 85.1186,
          country: 'India',
          fssaiLicenseNo: '10423000001234',
          storeTiming: { is24Hours: false, openTime: '08:00', closeTime: '22:00' },
        },
        isActive: true,
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      });
      seller = {
        _id: insertRes.insertedId,
        name: 'Patna Fresh Mart',
        sellerStoreAddress: {
          businessName: 'Patna Fresh Mart',
          state: 'Bihar',
          district: 'Patna',
        },
      };
    }

    // Lookup GST slabs & Units
    const gstSlabs = await gstCol.find({}).toArray();
    const findGst = (rate) => gstSlabs.find((g) => Number(g.rate) === rate) || null;
    const gst0 = findGst(0);
    const gst5 = findGst(5);
    const gst12 = findGst(12);
    const gst18 = findGst(18);

    const units = await unitsCol.find({}).toArray();
    const findUnit = (keyword) =>
      units.find(
        (u) =>
          String(u.unitName || '').toLowerCase().includes(keyword) ||
          String(u.symbol || '').toLowerCase() === keyword
      ) || units[0] || null;
    const kgUnit = findUnit('kg');
    const gUnit = findUnit('gram');
    const lUnit = findUnit('lit');
    const pcUnit = findUnit('piece') || findUnit('pc');

    // 3. Seed Categories
    const categorySeeds = [
      {
        name: 'Groceries & Staples',
        description: 'Rice, pulses, flour, cooking oils, and everyday pantry essentials.',
        icon: 'Wheat',
        platformCommission: 10,
        gstSlab: gst5?._id || null,
      },
      {
        name: 'Fresh Fruits & Vegetables',
        description: 'Farm-fresh seasonal fruits, vegetables, and herbs.',
        icon: 'Apple',
        platformCommission: 5,
        gstSlab: gst0?._id || null,
      },
      {
        name: 'Dairy & Beverages',
        description: 'Fresh milk, tea, coffee, juices, and health drinks.',
        icon: 'Coffee',
        platformCommission: 8,
        gstSlab: gst12?._id || null,
      },
      {
        name: 'Electronics & Accessories',
        description: 'Audio gear, chargers, cables, and everyday tech accessories.',
        icon: 'Package',
        platformCommission: 25,
        gstSlab: gst18?._id || null,
      },
      {
        name: 'Fashion & Apparel',
        description: 'Everyday clothing, t-shirts, and casual wear.',
        icon: 'ShoppingBag',
        platformCommission: 20,
        gstSlab: gst12?._id || null,
      },
    ];

    const categoryMap = {};
    for (const seed of categorySeeds) {
      let existing = await categoriesCol.findOne({ name: seed.name });
      if (!existing) {
        const res = await categoriesCol.insertOne({
          ...seed,
          parents: [],
          coverImage: '',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        existing = { _id: res.insertedId, ...seed };
      }
      categoryMap[seed.name] = existing;
    }

    // 4. Seed Products (with and without variants)
    const superAdmin = await usersCol.findOne({ roles: 'super_admin' });
    const approverId = superAdmin?._id || seller._id;

    const productSeeds = [
      // WITHOUT VARIANTS (3 products)
      {
        name: 'Fresh Shimla Apples',
        slug: 'fresh-shimla-apples-1kg',
        sku: 'BD-FRT-001',
        brand: 'Himalayan Fresh',
        categoryId: categoryMap['Fresh Fruits & Vegetables']._id,
        shortDescription: 'Crisp, naturally sweet Shimla apples handpicked for daily nutrition.',
        description: 'Farm-fresh Grade A Shimla apples, washed and packed hygienically. Rich in fiber and antioxidants.',
        highlights: ['100% Farm Fresh', 'Crisp & Juicy', 'Hygienically Packed'],
        tags: ['apples', 'fruits', 'fresh', 'shimla'],
        mrp: 180,
        sellingPrice: 145,
        costPrice: 110,
        discountPercent: 19.44,
        gstSlab: gst0?._id || null,
        gstRate: gst0?.rate ?? 0,
        isGstInclusive: true,
        hsnCode: '0808',
        platformCommission: 5,
        unitId: kgUnit?._id || null,
        unitValue: 1,
        stockQuantity: 60,
        hasVariants: false,
        variants: [],
        specifications: [
          { key: 'Origin', value: 'Himachal Pradesh' },
          { key: 'Shelf Life', value: '7 Days refrigerated' },
        ],
        weight: 1000,
        weightUnit: 'g',
        shippingCharge: 20,
        isFreeShipping: false,
        isPerishable: true,
      },
      {
        name: 'Amul Taaza Toned Milk 1L',
        slug: 'amul-taaza-toned-milk-1l',
        sku: 'BD-DRY-001',
        brand: 'Amul',
        categoryId: categoryMap['Dairy & Beverages']._id,
        shortDescription: 'UHT treated toned milk with 3% fat, no preservatives.',
        description: 'Amul Taaza Milky Milk stays fresh without refrigeration until opened. Ideal for tea, coffee, and daily nutrition.',
        highlights: ['UHT Treated', 'No Preservatives', '3% Milk Fat'],
        tags: ['milk', 'dairy', 'amul', 'toned milk'],
        mrp: 74,
        sellingPrice: 70,
        costPrice: 62,
        discountPercent: 5.41,
        gstSlab: gst0?._id || null,
        gstRate: gst0?.rate ?? 0,
        isGstInclusive: true,
        hsnCode: '0401',
        platformCommission: 8,
        unitId: lUnit?._id || null,
        unitValue: 1,
        stockQuantity: 120,
        hasVariants: false,
        variants: [],
        specifications: [
          { key: 'Pack Type', value: 'Tetra Pak' },
          { key: 'Fat Content', value: '3.0%' },
        ],
        weight: 1050,
        weightUnit: 'g',
        shippingCharge: 0,
        isFreeShipping: true,
        fssaiLicenseNo: '10012021000071',
      },
      {
        name: 'boAt BassHeads 100 Wired Earphones',
        slug: 'boat-bassheads-100-wired-earphones',
        sku: 'BD-ELC-001',
        brand: 'boAt',
        modelNumber: 'BassHeads 100',
        categoryId: categoryMap['Electronics & Accessories']._id,
        shortDescription: 'Hawk-inspired in-ear wired earphones with 10mm drivers and inline mic.',
        description: 'Features 10mm dynamic drivers for extra bass, 1.2m tangle-free cable, and integrated mic for hands-free calls.',
        highlights: ['10mm Dynamic Drivers', 'Built-in HD Microphone', '1 Year Warranty'],
        tags: ['earphones', 'boat', 'audio', 'wired'],
        mrp: 999,
        sellingPrice: 399,
        costPrice: 280,
        discountPercent: 60.06,
        gstSlab: gst18?._id || null,
        gstRate: gst18?.rate ?? 18,
        isGstInclusive: true,
        hsnCode: '8518',
        platformCommission: 25,
        unitId: pcUnit?._id || null,
        unitValue: 1,
        stockQuantity: 45,
        hasVariants: false,
        variants: [],
        specifications: [
          { key: 'Connector', value: '3.5mm Jack' },
          { key: 'Cable Length', value: '1.2 Meters' },
          { key: 'Driver Size', value: '10mm' },
        ],
        weight: 120,
        weightUnit: 'g',
        shippingCharge: 40,
        isFreeShipping: false,
        warrantyPeriod: '1 Year Manufacturer Warranty',
      },

      // WITH VARIANTS (3 products)
      {
        name: 'India Gate Basmati Rice Classic',
        slug: 'india-gate-basmati-rice-classic',
        sku: 'BD-GRC-001',
        brand: 'India Gate',
        categoryId: categoryMap['Groceries & Staples']._id,
        shortDescription: 'Aged extra-long grain basmati rice for biryani and pulao.',
        description: '2-year aged extra-long slender grains with authentic aroma and non-sticky fluffy texture after cooking.',
        highlights: ['2-Year Aged', 'Extra Long Grain', 'Aromatic & Fluffy'],
        tags: ['rice', 'basmati', 'grocery', 'staples'],
        mrp: 160,
        sellingPrice: 139,
        costPrice: 110,
        discountPercent: 13.13,
        gstSlab: gst5?._id || null,
        gstRate: gst5?.rate ?? 5,
        isGstInclusive: true,
        hsnCode: '1006',
        platformCommission: 10,
        unitId: kgUnit?._id || null,
        unitValue: 1,
        stockQuantity: 150,
        hasVariants: true,
        variants: [
          {
            sku: 'BD-GRC-001-1KG',
            name: '1 kg Pack',
            attributes: [{ key: 'Pack Size', value: '1 kg' }],
            mrp: 160,
            sellingPrice: 139,
            stockQuantity: 60,
            image: '',
          },
          {
            sku: 'BD-GRC-001-5KG',
            name: '5 kg Pack',
            attributes: [{ key: 'Pack Size', value: '5 kg' }],
            mrp: 750,
            sellingPrice: 649,
            stockQuantity: 55,
            image: '',
          },
          {
            sku: 'BD-GRC-001-10KG',
            name: '10 kg Bag',
            attributes: [{ key: 'Pack Size', value: '10 kg' }],
            mrp: 1450,
            sellingPrice: 1249,
            stockQuantity: 35,
            image: '',
          },
        ],
        specifications: [
          { key: 'Grain Type', value: 'Extra Long Basmati' },
          { key: 'Aging', value: '24 Months' },
        ],
        weight: 1000,
        weightUnit: 'g',
        shippingCharge: 30,
        isFreeShipping: false,
        fssaiLicenseNo: '10013011001264',
      },
      {
        name: 'Bazardoot Organic Darjeeling Green Tea',
        slug: 'bazardoot-organic-darjeeling-green-tea',
        sku: 'BD-BEV-001',
        brand: 'Bazardoot Organics',
        categoryId: categoryMap['Dairy & Beverages']._id,
        shortDescription: 'Whole-leaf antioxidant-rich Darjeeling green tea.',
        description: 'Single-estate organic green tea leaves harvested in spring, packed fresh to preserve natural polyphenols.',
        highlights: ['100% Organic Whole Leaf', 'Rich in Antioxidants', 'Zero Bitterness'],
        tags: ['green tea', 'organic', 'darjeeling', 'tea'],
        mrp: 299,
        sellingPrice: 249,
        costPrice: 170,
        discountPercent: 16.72,
        gstSlab: gst5?._id || null,
        gstRate: gst5?.rate ?? 5,
        isGstInclusive: true,
        hsnCode: '0902',
        platformCommission: 8,
        unitId: gUnit?._id || null,
        unitValue: 100,
        stockQuantity: 85,
        hasVariants: true,
        variants: [
          {
            sku: 'BD-BEV-001-100G',
            name: '100g Tin',
            attributes: [
              { key: 'Weight', value: '100g' },
              { key: 'Packaging', value: 'Tin Caddy' },
            ],
            mrp: 299,
            sellingPrice: 249,
            stockQuantity: 50,
            image: '',
          },
          {
            sku: 'BD-BEV-001-250G',
            name: '250g Refill Pouch',
            attributes: [
              { key: 'Weight', value: '250g' },
              { key: 'Packaging', value: 'Zipper Pouch' },
            ],
            mrp: 649,
            sellingPrice: 529,
            stockQuantity: 35,
            image: '',
          },
        ],
        specifications: [
          { key: 'Origin', value: 'Darjeeling, West Bengal' },
          { key: 'Caffeine', value: 'Low' },
        ],
        weight: 150,
        weightUnit: 'g',
        shippingCharge: 0,
        isFreeShipping: true,
      },
      {
        name: 'Classic Cotton Polo T-Shirt',
        slug: 'classic-cotton-polo-t-shirt',
        sku: 'BD-FSH-001',
        brand: 'UrbanWeave',
        categoryId: categoryMap['Fashion & Apparel']._id,
        shortDescription: 'Breathable 100% combed cotton pique polo t-shirt.',
        description: 'Soft bio-washed 220 GSM cotton pique polo with ribbed collar and regular fit for all-day comfort.',
        highlights: ['100% Combed Cotton', '220 GSM Bio-Washed', 'Pre-Shrunk Fabric'],
        tags: ['tshirt', 'polo', 'cotton', 'fashion'],
        mrp: 999,
        sellingPrice: 599,
        costPrice: 360,
        discountPercent: 40.04,
        gstSlab: gst12?._id || null,
        gstRate: gst12?.rate ?? 12,
        isGstInclusive: true,
        hsnCode: '6105',
        platformCommission: 20,
        unitId: pcUnit?._id || null,
        unitValue: 1,
        stockQuantity: 90,
        hasVariants: true,
        variants: [
          {
            sku: 'BD-FSH-001-NVY-M',
            name: 'Navy Blue - M',
            attributes: [
              { key: 'Color', value: 'Navy Blue' },
              { key: 'Size', value: 'M' },
            ],
            mrp: 999,
            sellingPrice: 599,
            stockQuantity: 30,
            image: '',
          },
          {
            sku: 'BD-FSH-001-NVY-L',
            name: 'Navy Blue - L',
            attributes: [
              { key: 'Color', value: 'Navy Blue' },
              { key: 'Size', value: 'L' },
            ],
            mrp: 999,
            sellingPrice: 599,
            stockQuantity: 35,
            image: '',
          },
          {
            sku: 'BD-FSH-001-GRY-XL',
            name: 'Charcoal Grey - XL',
            attributes: [
              { key: 'Color', value: 'Charcoal Grey' },
              { key: 'Size', value: 'XL' },
            ],
            mrp: 1099,
            sellingPrice: 649,
            stockQuantity: 25,
            image: '',
          },
        ],
        specifications: [
          { key: 'Fabric', value: '100% Cotton Pique' },
          { key: 'Fit', value: 'Regular Fit' },
        ],
        weight: 280,
        weightUnit: 'g',
        shippingCharge: 35,
        isFreeShipping: false,
      },
    ];

    for (const seed of productSeeds) {
      const existing = await productsCol.findOne({ slug: seed.slug });
      if (!existing) {
        await productsCol.insertOne({
          ...seed,
          sellerId: seller._id,
          sellerName: seller.sellerStoreAddress?.businessName || seller.name,
          sellerState: seller.sellerStoreAddress?.state || 'Bihar',
          sellerDistrict: seller.sellerStoreAddress?.district || 'Patna',
          subCategoryIds: [],
          barcode: '',
          manufacturer: seed.brand,
          modelNumber: seed.modelNumber || '',
          coverImage: '',
          images: [],
          videoUrl: '',
          offerId: null,
          lowStockThreshold: 5,
          trackInventory: true,
          allowBackorder: false,
          minOrderQuantity: 1,
          maxOrderQuantity: 0,
          length: 15,
          width: 12,
          height: 8,
          estimatedDispatchDays: 1,
          isCodAvailable: true,
          countryOfOrigin: 'India',
          isReturnable: true,
          returnWindowDays: 7,
          isReplaceable: true,
          warrantyPeriod: seed.warrantyPeriod || '',
          manufacturingDate: null,
          expiryDate: null,
          fssaiLicenseNo: seed.fssaiLicenseNo || '',
          isFragile: false,
          isPerishable: Boolean(seed.isPerishable),
          requiresPrescription: false,
          isFeatured: true,
          isQuickProduct: false,
          isActive: true,
          isApproved: true,
          approvedBy: approverId,
          approvedAt: now,
          approvalNote: 'Initial catalog seed',
          metaTitle: seed.name,
          metaDescription: seed.shortDescription,
          metaKeywords: seed.tags.join(', '),
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  },

  /**
   * Revert the migration
   * @param {import('mongodb').Db} db
   */
  async down(db) {
    await db.collection('products').deleteMany({
      slug: {
        $in: [
          'fresh-shimla-apples-1kg',
          'amul-taaza-toned-milk-1l',
          'boat-bassheads-100-wired-earphones',
          'india-gate-basmati-rice-classic',
          'bazardoot-organic-darjeeling-green-tea',
          'classic-cotton-polo-t-shirt',
        ],
      },
    });
  },
};
