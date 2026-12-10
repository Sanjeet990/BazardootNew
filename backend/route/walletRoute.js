const express = require('express');
const router = express.Router();
const walletController = require('../controller/walletController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/me', walletController.getMyWallet);
router.post('/topup', walletController.initiateTopup);
router.post('/topup/:id/verify', walletController.verifyTopup);

router.put('/settings', restrictTo('super_admin', 'admin'), walletController.updateGlobalWalletSettings);

module.exports = router;
