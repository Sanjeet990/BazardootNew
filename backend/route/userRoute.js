const express = require('express');
const router = express.Router();
const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserPassword,
  verifyUserContact,
  toggleBanUser,
  updateUserRoles,
  updateUserStates,
  updateUserDistricts,
  updateSellerAreas,
  updateFranchiseArea,
  updateUserWalletSettings,
  deleteUser,
  uploadUserDocument,
  viewUserDocument,
} = require('../controller/userController');
const {
  getUserAddresses,
  addUserAddress,
  updateUserAddress,
  setDefaultUserAddress,
  deleteUserAddress,
  updateSellerStoreAddress,
  updateFranchiseOfficeAddress,
} = require('../controller/userAddressController');
const {
  getUserBankDetails,
  addUserBankDetail,
  updateUserBankDetail,
  deleteUserBankDetail,
} = require('../controller/userBankController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadUserDocumentMiddleware } = require('../middleware/uploadMiddleware');

// All User Management endpoints require authentication
router.use(protect);

// Current-user ("me") address management (any authenticated user, own data only).
// Placed before /:id routes so "me" is not captured as a user id.
const setMeParam = (req, _res, next) => {
  req.params.id = req.user._id.toString();
  next();
};
router.get('/me/addresses', setMeParam, getUserAddresses);
router.post('/me/addresses', setMeParam, addUserAddress);
router.put('/me/addresses/:addressId', setMeParam, updateUserAddress);
router.patch('/me/addresses/:addressId/default', setMeParam, setDefaultUserAddress);
router.delete('/me/addresses/:addressId', setMeParam, deleteUserAddress);

// User Management RBAC: Super Admin, Admin, and Customer Service.
// Support agents are strictly READ-ONLY: they may search and inspect users,
// but never create, update, ban, or delete them.
const USER_MGMT_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'customer_support_agent',
];
const USER_READ_ROLES = [...USER_MGMT_ROLES];
const USER_WRITE_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

// Password reset RBAC: Super Admin, Admin, and Customer Support Manager only
const USER_PASSWORD_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

router.get('/', restrictTo(...USER_READ_ROLES), getUsers);
router.get('/:id', restrictTo(...USER_READ_ROLES), getUserById);
router.post('/', restrictTo(...USER_WRITE_ROLES), createUser);
router.put('/:id', restrictTo(...USER_WRITE_ROLES), updateUser);
router.patch('/:id/ban', restrictTo(...USER_WRITE_ROLES), toggleBanUser);
router.patch('/:id/roles', restrictTo(...USER_WRITE_ROLES), updateUserRoles);
router.patch('/:id/password', restrictTo(...USER_PASSWORD_ROLES), updateUserPassword);
router.patch('/:id/verify', restrictTo(...USER_PASSWORD_ROLES), verifyUserContact);
router.put('/:id/states', restrictTo(...USER_WRITE_ROLES), updateUserStates);
router.put('/:id/districts', restrictTo(...USER_WRITE_ROLES), updateUserDistricts);
router.put('/:id/seller-areas', restrictTo(...USER_WRITE_ROLES), updateSellerAreas);
router.put('/:id/seller-store-address', restrictTo(...USER_WRITE_ROLES), updateSellerStoreAddress);
router.put('/:id/franchise-area', restrictTo(...USER_WRITE_ROLES), updateFranchiseArea);
router.put('/:id/franchise-office-address', restrictTo(...USER_WRITE_ROLES), updateFranchiseOfficeAddress);
router.post(
  '/:id/documents/:code',
  restrictTo(...USER_WRITE_ROLES),
  uploadUserDocumentMiddleware,
  uploadUserDocument
);
router.get('/:id/documents/:code/view', restrictTo(...USER_READ_ROLES), viewUserDocument);

// User Shipping Addresses (Indian shipping address management on behalf of user)
router.get('/:id/addresses', restrictTo(...USER_READ_ROLES), getUserAddresses);
router.post('/:id/addresses', restrictTo(...USER_WRITE_ROLES), addUserAddress);
router.put('/:id/addresses/:addressId', restrictTo(...USER_WRITE_ROLES), updateUserAddress);
router.patch('/:id/addresses/:addressId/default', restrictTo(...USER_WRITE_ROLES), setDefaultUserAddress);
router.delete('/:id/addresses/:addressId', restrictTo(...USER_WRITE_ROLES), deleteUserAddress);

// User Bank Details (Admin managed)
router.get('/:id/bank-details', restrictTo(...USER_READ_ROLES), getUserBankDetails);
router.post('/:id/bank-details', restrictTo('super_admin', 'admin'), addUserBankDetail);
router.put('/:id/bank-details/:bankId', restrictTo('super_admin', 'admin'), updateUserBankDetail);
router.delete('/:id/bank-details/:bankId', restrictTo('super_admin', 'admin'), deleteUserBankDetail);

// User Wallet Override & Adjustment (Admin)
router.patch('/:id/wallet', restrictTo('super_admin', 'admin'), updateUserWalletSettings);

// Deletions strictly restricted to Admins
router.delete('/:id', restrictTo('super_admin', 'admin'), deleteUser);

module.exports = router;
