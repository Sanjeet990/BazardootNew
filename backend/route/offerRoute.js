const express = require('express');
const router = express.Router();
const offerController = require('../controller/offerController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Offers are visible/creatable by admins plus the field roles that own a scope.
const OFFER_MANAGER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'seller'];
const OFFER_PRODUCT_READ_ROLES = [...OFFER_MANAGER_ROLES, 'customer_support_manager'];

router.use(protect);

router.get('/seller/:sellerId', restrictTo(...OFFER_PRODUCT_READ_ROLES), offerController.getSellerOffers);
router.get('/lookup/sellers', restrictTo(...OFFER_MANAGER_ROLES), offerController.lookupOfferSellers);
router.get('/', restrictTo(...OFFER_MANAGER_ROLES), offerController.getOffers);
router.get('/:id', restrictTo(...OFFER_MANAGER_ROLES), offerController.getOfferById);
router.post('/', restrictTo(...OFFER_MANAGER_ROLES), offerController.createOffer);
router.put('/:id', restrictTo(...OFFER_MANAGER_ROLES), offerController.updateOffer);
router.delete('/:id', restrictTo(...OFFER_MANAGER_ROLES), offerController.deleteOffer);

module.exports = router;
