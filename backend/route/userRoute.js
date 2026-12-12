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

// User Management RBAC: Super Admin, Admin, and Customer Service
const USER_MGMT_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'customer_support_agent',
];

// Password reset RBAC: Super Admin, Admin, and Customer Support Manager only
const USER_PASSWORD_ROLES = ['super_admin', 'admin', 'customer_support_manager'];

// Regional managers (SPM = state, DPM = district) may manage sellers and
// franchises of their own region (plus DPMs, for an SPM). Route RBAC admits
// the roles; userController/userAddressController enforce the jurisdiction
// scope per target user (zero-trust parity). Sensitive endpoints below
// (roles, password, verify, wallet, bank writes) stay global-only.
const REGIONAL_USER_ROLES = ['spm', 'dpm'];
const USER_MGMT_OR_REGIONAL = [...USER_MGMT_ROLES, ...REGIONAL_USER_ROLES];

router.get('/', restrictTo(...USER_MGMT_OR_REGIONAL), getUsers);
router.get('/:id', restrictTo(...USER_MGMT_OR_REGIONAL), getUserById);
router.post('/', restrictTo(...USER_MGMT_OR_REGIONAL), createUser);
router.put('/:id', restrictTo(...USER_MGMT_OR_REGIONAL), updateUser);
router.patch('/:id/ban', restrictTo(...USER_MGMT_OR_REGIONAL), toggleBanUser);
router.patch('/:id/roles', restrictTo(...USER_MGMT_ROLES), updateUserRoles);
router.patch('/:id/password', restrictTo(...USER_PASSWORD_ROLES), updateUserPassword);
router.patch('/:id/verify', restrictTo(...USER_PASSWORD_ROLES), verifyUserContact);
router.put('/:id/states', restrictTo(...USER_MGMT_ROLES), updateUserStates);
// SPM may assign districts only to DPMs inside their own state(s) (controller-enforced).
router.put('/:id/districts', restrictTo(...USER_MGMT_ROLES, 'spm'), updateUserDistricts);
router.put('/:id/seller-areas', restrictTo(...USER_MGMT_OR_REGIONAL), updateSellerAreas);
router.put('/:id/seller-store-address', restrictTo(...USER_MGMT_OR_REGIONAL), updateSellerStoreAddress);
router.put('/:id/franchise-area', restrictTo(...USER_MGMT_OR_REGIONAL), updateFranchiseArea);
router.put('/:id/franchise-office-address', restrictTo(...USER_MGMT_OR_REGIONAL), updateFranchiseOfficeAddress);
router.post(
  '/:id/documents/:code',
  restrictTo(...USER_MGMT_OR_REGIONAL),
  uploadUserDocumentMiddleware,
  uploadUserDocument
);
router.get('/:id/documents/:code/view', restrictTo(...USER_MGMT_OR_REGIONAL), viewUserDocument);

// User Shipping Addresses (Indian shipping address management on behalf of user)
router.get('/:id/addresses', restrictTo(...USER_MGMT_OR_REGIONAL), getUserAddresses);
router.post('/:id/addresses', restrictTo(...USER_MGMT_OR_REGIONAL), addUserAddress);
router.put('/:id/addresses/:addressId', restrictTo(...USER_MGMT_OR_REGIONAL), updateUserAddress);
router.patch('/:id/addresses/:addressId/default', restrictTo(...USER_MGMT_OR_REGIONAL), setDefaultUserAddress);
router.delete('/:id/addresses/:addressId', restrictTo(...USER_MGMT_OR_REGIONAL), deleteUserAddress);

// User Bank Details (Admin managed)
router.get('/:id/bank-details', restrictTo(...USER_MGMT_ROLES), getUserBankDetails);
router.post('/:id/bank-details', restrictTo('super_admin', 'admin'), addUserBankDetail);
router.put('/:id/bank-details/:bankId', restrictTo('super_admin', 'admin'), updateUserBankDetail);
router.delete('/:id/bank-details/:bankId', restrictTo('super_admin', 'admin'), deleteUserBankDetail);

// User Wallet Override & Adjustment (Admin)
router.patch('/:id/wallet', restrictTo('super_admin', 'admin'), updateUserWalletSettings);

// Deletions: Admins globally; SPM/DPM only for in-region sellers/franchises
// (controller-enforced jurisdiction scope, confirm-modal on the frontend).
router.delete('/:id', restrictTo('super_admin', 'admin', 'spm', 'dpm'), deleteUser);

module.exports = router;
