module.exports = {
  /**
   * Seed standard ecommerce document types
   * @param {import('mongodb').Db} db
   * @param {import('mongodb').MongoClient} client
   */
  async up(db) {
    const documentTypes = [
      { name: 'ID Proof', code: 'id_proof', description: 'National identity card, Voter ID, or Passport', isRequired: true, isActive: true },
      { name: 'Address Proof', code: 'address_proof', description: 'Utility bill, Aadhaar card, or domicile certificate', isRequired: true, isActive: true },
      { name: 'Bank Details', code: 'bank_details', description: 'Cancelled cheque, passbook copy, or bank statement', isRequired: true, isActive: true },
      { name: 'Driving License', code: 'driving_license', description: 'Valid regional transport driving license', isRequired: false, isActive: true },
      { name: 'Registration Card', code: 'registration_card', description: 'Vehicle registration certificate (RC)', isRequired: false, isActive: true },
      { name: 'Insurance', code: 'insurance', description: 'Vehicle, business, or operational insurance policy', isRequired: false, isActive: true },
      { name: 'Polution Certificate', code: 'polution_certificate', description: 'Valid pollution under control (PUC) certificate', isRequired: false, isActive: true },
      { name: 'Offer Letter / Appointment Letter', code: 'offer_letter_appointment_letter', description: 'Official corporate appointment or offer letter', isRequired: false, isActive: true },
      { name: 'Office Agreement / Propritor NOC', code: 'office_agreement_propritor_noc', description: 'Premises lease agreement or proprietor NOC document', isRequired: false, isActive: true },
      { name: 'Trade License', code: 'trade_license', description: 'Municipal trade license or local enterprise permit', isRequired: false, isActive: true },
      { name: 'Agreement', code: 'agreement', description: 'Executed franchise, merchant, or partnership agreement', isRequired: false, isActive: true },
      { name: 'Electric Bill / Internet Bill', code: 'electric_bill_internet_bill', description: 'Latest electricity or commercial internet bill', isRequired: false, isActive: true },
      { name: 'GSTIN Certificate', code: 'gstin_certificate', description: 'Goods and Services Tax Identification Number certificate', isRequired: false, isActive: true },
      { name: 'PAN card', code: 'pan_card', description: 'Permanent Account Number card copy', isRequired: true, isActive: true },
      { name: 'Fassai license', code: 'fassai_license', description: 'Food Safety and Standards Authority of India (FSSAI) license', isRequired: false, isActive: true },
    ];

    const now = new Date();
    for (const doc of documentTypes) {
      await db.collection('documenttypes').updateOne(
        { code: doc.code },
        {
          $setOnInsert: {
            ...doc,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    }
  },

  /**
   * Revert migration
   * @param {import('mongodb').Db} db
   * @param {import('mongodb').MongoClient} client
   */
  async down(db) {
    await db.collection('documenttypes').deleteMany({
      code: {
        $in: [
          'id_proof',
          'address_proof',
          'bank_details',
          'driving_license',
          'registration_card',
          'insurance',
          'polution_certificate',
          'offer_letter_appointment_letter',
          'office_agreement_propritor_noc',
          'trade_license',
          'agreement',
          'electric_bill_internet_bill',
          'gstin_certificate',
          'pan_card',
          'fassai_license',
        ],
      },
    });
  },
};
