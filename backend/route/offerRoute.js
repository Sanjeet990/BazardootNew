const express = require('express');
const router = express.Router();
const offerController = require('../controller/offerController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// Offers are visible/creatable by admins plus the field roles that own a scope.
const OFFER_MANAGER_ROLES = ['super_admin', 'admin', 'spm', 'dpm', 'seller'];

router.use(protect);
router.use(restrictTo(...OFFER_MANAGER_ROLES));

router.get('/', offerController.getOffers);
router.get('/seller/:sellerId', offerController.getSellerOffers);
router.get('/:id', offerController.getOfferById);
router.post('/', offerController.createOffer);
router.put('/:id', offerController.updateOffer);
router.delete('/:id', offerController.deleteOffer);

module.exports = router;
