const bcrypt = require('bcryptjs');

module.exports = {
  /**
   * Run the migrations.
   */
  async up(db, client) {
    const saltRounds = 10;
    const plainPassword = '12345';
    const hashedPassword = await bcrypt.hash(plainPassword, saltRounds);

    const superAdminUser = {
      name: 'Sanjeet Pathak',
      email: 'sanjeet@admin.com',
      mobile: '7903003794',
      password: hashedPassword,
      roles: ['super_admin'],
      assignedRoles: [
        {
          role: 'super_admin',
          department: 'executive',
          jurisdiction: {
            state: 'All',
            district: 'All',
            franchiseCode: 'HEADQUARTERS',
          },
          isActive: true,
        },
      ],
      isVerified: {
        email: true,
        mobile: true,
      },
      isActive: true,
      avatar: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Upsert first super admin user
    await db.collection('users').updateOne(
      { email: superAdminUser.email },
      { $set: superAdminUser },
      { upsert: true }
    );
  },

  /**
   * Reverse the migrations.
   */
  async down(db, client) {
    await db.collection('users').deleteOne({ email: 'sanjeet@admin.com' });
  },
};
