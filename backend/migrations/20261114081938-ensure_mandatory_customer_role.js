module.exports = {
  /**
   * Run the migrations.
   * Ensures every existing and seeded user has the mandatory 'customer' role.
   */
  async up(db, client) {
    // 1. Add 'customer' role to any user who doesn't already have it
    await db.collection('users').updateMany(
      { roles: { $ne: 'customer' } },
      { $addToSet: { roles: 'customer' } }
    );

    // 2. Ensure super_admin specifically has assignedRoles entry for customer if missing
    await db.collection('users').updateOne(
      { email: 'sanjeet@admin.com' },
      {
        $addToSet: {
          roles: 'customer',
          assignedRoles: {
            role: 'customer',
            department: 'customer',
            isActive: true,
          },
        },
      }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    // Only pull customer from users who have multiple roles (leave pure customers intact)
    await db.collection('users').updateMany(
      { email: 'sanjeet@admin.com' },
      {
        $pull: {
          roles: 'customer',
          assignedRoles: { role: 'customer' },
        },
      }
    );
  },
};
