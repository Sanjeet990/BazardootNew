module.exports = {
  /**
   * Run the migrations.
   */
  async up(db, client) {
    const roles = [
      // 1. Executive / Governance
      {
        name: 'super_admin',
        displayName: 'Super Admin',
        description: 'Complete system access, governance, and master control.',
        level: 100,
        parentRole: null,
        department: 'executive',
        scope: 'global',
        permissions: ['*'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'admin',
        displayName: 'System Admin',
        description: 'Operations management, platform administration, and department oversight.',
        level: 90,
        parentRole: 'super_admin',
        department: 'executive',
        scope: 'global',
        permissions: ['admin:*', 'users:*', 'spm:*', 'dpm:*', 'catalog:*', 'orders:*'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // 2. Regional Hierarchy: SPM -> DPM -> Franchise -> Seller
      {
        name: 'spm',
        displayName: 'State Project Manager (SPM)',
        description: 'Manages an entire state: regional operations, DPMs, franchise networks, and state revenue.',
        level: 80,
        parentRole: 'admin',
        department: 'regional_operations',
        scope: 'state',
        permissions: ['spm:manage', 'dpm:*', 'franchise:*', 'seller:read', 'orders:state_read', 'reports:state'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'dpm',
        displayName: 'District Project Manager (DPM)',
        description: 'Manages an entire district: district operations, local franchises, and onboarding.',
        level: 70,
        parentRole: 'spm',
        department: 'regional_operations',
        scope: 'district',
        permissions: ['dpm:manage', 'franchise:*', 'seller:*', 'orders:district_read', 'reports:district'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'franchise',
        displayName: 'Franchise Partner',
        description: 'Manages local zone franchise, seller hubs, local deliveries, and commission tracking.',
        level: 60,
        parentRole: 'dpm',
        department: 'commercial',
        scope: 'franchise',
        permissions: ['franchise:manage', 'seller:onboard', 'orders:local_read', 'commission:read'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'seller',
        displayName: 'Merchant / Seller',
        description: 'Product catalog owner, inventory management, store orders, and vendor payouts.',
        level: 50,
        parentRole: 'franchise',
        department: 'commercial',
        scope: 'store',
        permissions: ['catalog:own', 'inventory:own', 'orders:own', 'payout:own'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // 3. Functional Department Roles (Parallel)
      // Sales
      {
        name: 'sales_manager',
        displayName: 'Sales Manager',
        description: 'Supervises sales executives, regional targets, merchant acquisition campaigns.',
        level: 65,
        parentRole: 'admin',
        department: 'sales',
        scope: 'global',
        permissions: ['sales:manage', 'leads:*', 'campaigns:*', 'reports:sales'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'sales_executive',
        displayName: 'Sales Executive',
        description: 'Field operations, merchant acquisition, and onboarding leads.',
        level: 45,
        parentRole: 'sales_manager',
        department: 'sales',
        scope: 'district',
        permissions: ['leads:own', 'seller:onboard'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // Billing & Accounts
      {
        name: 'billing_manager',
        displayName: 'Billing & Finance Manager',
        description: 'Oversees vendor settlements, invoice audits, GST, reconciliation, and refunds.',
        level: 65,
        parentRole: 'admin',
        department: 'billing',
        scope: 'global',
        permissions: ['billing:manage', 'settlements:*', 'invoices:*', 'refunds:approve'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'billing_executive',
        displayName: 'Billing Executive',
        description: 'Processes daily transactions, payment verifications, and disputes.',
        level: 45,
        parentRole: 'billing_manager',
        department: 'billing',
        scope: 'global',
        permissions: ['invoices:read', 'invoices:create', 'refunds:process'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // Customer Support
      {
        name: 'customer_support_manager',
        displayName: 'Customer Support Manager',
        description: 'Supervises customer tickets, dispute resolutions, and support SLAs.',
        level: 65,
        parentRole: 'admin',
        department: 'customer_support',
        scope: 'global',
        permissions: ['tickets:manage', 'support:escalation', 'disputes:resolve'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'customer_support_agent',
        displayName: 'Customer Support Agent',
        description: 'Frontline customer helpdesk, handles inquiries, order tracking assistance.',
        level: 45,
        parentRole: 'customer_support_manager',
        department: 'customer_support',
        scope: 'global',
        permissions: ['tickets:reply', 'orders:read', 'customers:read'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // Warehouse & Logistics
      {
        name: 'warehouse_manager',
        displayName: 'Warehouse & Fulfillment Manager',
        description: 'Manages central fulfillment centers, shipping dispatch, and stock transfers.',
        level: 60,
        parentRole: 'admin',
        department: 'logistics',
        scope: 'district',
        permissions: ['warehouse:manage', 'dispatch:*', 'inventory:audit'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'delivery_partner',
        displayName: 'Delivery Partner / Rider',
        description: 'Last-mile package delivery, OTP fulfillment, and cash collection.',
        level: 30,
        parentRole: 'warehouse_manager',
        department: 'logistics',
        scope: 'district',
        permissions: ['delivery:assigned', 'orders:status_update'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // 4. End Customer
      {
        name: 'customer',
        displayName: 'Shopper / Customer',
        description: 'Standard ecommerce consumer account: shopping, ordering, reviews, wishlist.',
        level: 10,
        parentRole: null,
        department: 'customer',
        scope: 'customer',
        permissions: ['shop:browse', 'orders:create', 'profile:manage'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    // Upsert roles so re-running migration is idempotent
    for (const role of roles) {
      await db.collection('roles').updateOne(
        { name: role.name },
        { $set: role },
        { upsert: true }
      );
    }
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    await db.collection('roles').deleteMany({});
  },
};
