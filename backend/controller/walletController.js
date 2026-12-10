const mongoose = require('mongoose');
const User = require('../models/User');
const SiteSetting = require('../models/SiteSetting');
const PaymentGatewayConfig = require('../models/PaymentGatewayConfig');
const WalletTransaction = require('../models/WalletTransaction');
const { discoverGateways, getGatewayById } = require('../paymentgateways');
const { getGlobalWalletEnabled, isWalletEnabledForUser } = require('../utils/walletHelper');
const { createPaymentRecord } = require('../utils/paymentRecordService');

/**
 * GET /api/wallet/me
 * Returns current user's wallet balance, effective enabled status, available top-up gateways (non-COD, non-wallet),
 * and paginated transaction history (15 per page).
 */
exports.getMyWallet = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 15));

    const [user, globalWalletEnabled, configs, transactions, total] = await Promise.all([
      User.findById(req.user._id).select('walletBalance walletEnabled').lean(),
      getGlobalWalletEnabled(),
      PaymentGatewayConfig.find({ isEnabled: true }).lean(),
      WalletTransaction.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      WalletTransaction.countDocuments({ userId: req.user._id }),
    ]);

    const effectiveEnabled = isWalletEnabledForUser(user, globalWalletEnabled);
    const enabledSet = new Set(configs.map((c) => c.gatewayId));
    const discovered = discoverGateways();

    const topupGateways = discovered
      .filter((g) => enabledSet.has(g.id) && g.id !== 'cod' && g.id !== 'wallet')
      .map((g) => ({
        id: g.id,
        name: g.meta.name,
        description: g.meta.description,
        type: g.meta.type || 'online',
        logoUrl: g.logoUrl || null,
      }));

    return res.status(200).json({
      status: 'success',
      data: {
        walletBalance: Math.round(Number(user?.walletBalance || 0) * 100) / 100,
        walletEnabled: effectiveEnabled,
        globalWalletEnabled,
        userWalletOverride: user?.walletEnabled ?? null,
        topupGateways,
        transactions,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getMyWallet Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load wallet.' });
  }
};

/**
 * POST /api/wallet/topup
 * Initiates adding money to the user's wallet using any enabled online payment gateway (excludes COD and Wallet).
 */
exports.initiateTopup = async (req, res) => {
  try {
    const amount = Math.round(Number(req.body?.amount || 0) * 100) / 100;
    const paymentMethod = String(req.body?.paymentMethod || '').trim().toLowerCase();

    if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid amount between ₹1 and ₹1,00,000.',
      });
    }

    if (!paymentMethod || paymentMethod === 'cod' || paymentMethod === 'wallet') {
      return res.status(400).json({
        status: 'error',
        message: 'Please select an online payment method (COD and Wallet cannot be used to add balance).',
      });
    }

    const globalWalletEnabled = await getGlobalWalletEnabled();
    if (!isWalletEnabledForUser(req.user, globalWalletEnabled)) {
      return res.status(403).json({
        status: 'error',
        message: 'Wallet is currently disabled for your account.',
      });
    }

    const gateway = getGatewayById(paymentMethod);
    const pgConfigDoc = await PaymentGatewayConfig.findOne({ gatewayId: paymentMethod, isEnabled: true }).lean();
    if (!gateway || !pgConfigDoc) {
      return res.status(400).json({
        status: 'error',
        message: 'Selected payment method is not currently available.',
      });
    }

    const tx = await WalletTransaction.create({
      userId: req.user._id,
      type: 'credit',
      amount,
      balanceAfter: Number(req.user.walletBalance || 0),
      purpose: 'topup',
      status: 'pending',
      paymentMethod,
      note: 'Wallet top-up initiated',
      createdBy: req.user._id,
    });

    const txOrderRef = `WLT-${Date.now().toString(36).toUpperCase()}-${String(tx._id).slice(-4).toUpperCase()}`;
    const originUrl = req.headers.origin || `${req.protocol}://${req.get('host')}`;
    const returnUrl = `${String(originUrl).replace(/\/$/, '')}/#wallet-payment/${tx._id}?cf_order_id={order_id}`;

    let paymentResult;
    try {
      paymentResult = await gateway.handler.initiatePayment({
        order: {
          _id: tx._id,
          orderNumber: txOrderRef,
          grandTotal: amount,
          deliveryAddress: {
            fullName: req.user.name || 'Customer',
            phone: req.user.mobile || '9999999999',
          },
        },
        user: req.user,
        config: pgConfigDoc.config || {},
        originUrl,
        gatewayOrderId: txOrderRef,
        returnUrl,
      });
    } catch (pgErr) {
      await WalletTransaction.findByIdAndDelete(tx._id);
      throw pgErr;
    }

    tx.paymentGatewayOrderId = paymentResult.gatewayOrderId || txOrderRef;
    tx.paymentSessionId = paymentResult.paymentSessionId || '';
    tx.paymentDetails = paymentResult.raw || {};
    await tx.save();

    return res.status(201).json({
      status: 'success',
      message: 'Wallet top-up initiated.',
      data: {
        transaction: tx,
        payment: paymentResult,
      },
    });
  } catch (error) {
    console.error('initiateTopup Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to initiate wallet top-up.',
    });
  }
};

/**
 * POST /api/wallet/topup/:id/verify
 * Verifies an online wallet top-up payment and atomically credits the user's wallet.
 */
exports.verifyTopup = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid transaction ID.' });
    }

    const tx = await WalletTransaction.findById(id);
    if (!tx) {
      return res.status(404).json({ status: 'error', message: 'Wallet transaction not found.' });
    }

    if (String(tx.userId) !== String(req.user._id)) {
      return res.status(403).json({ status: 'error', message: 'Unauthorized.' });
    }

    if (tx.status === 'completed') {
      const user = await User.findById(req.user._id).select('walletBalance').lean();
      return res.status(200).json({
        status: 'success',
        verified: true,
        paymentStatus: 'paid',
        walletBalance: Number(user?.walletBalance || 0),
        data: tx,
      });
    }

    const gateway = getGatewayById(tx.paymentMethod);
    const pgConfigDoc = await PaymentGatewayConfig.findOne({ gatewayId: tx.paymentMethod }).lean();
    if (!gateway) {
      return res.status(400).json({ status: 'error', message: 'Payment gateway module not found.' });
    }

    const verification = await gateway.handler.verifyPayment({
      order: {
        ...tx.toObject(),
        orderNumber: tx.paymentGatewayOrderId,
      },
      config: pgConfigDoc?.config || {},
    });

    if (verification.verified) {
      // Atomic claim so concurrent requests never double-credit
      const claimed = await WalletTransaction.findOneAndUpdate(
        { _id: tx._id, userId: req.user._id, status: { $ne: 'completed' } },
        {
          $set: {
            status: 'completed',
            paymentDetails: verification.raw || {},
            note: 'Added to wallet via ' + tx.paymentMethod.toUpperCase(),
          },
        },
        { new: true }
      );

      let updatedUser;
      if (claimed) {
        updatedUser = await User.findByIdAndUpdate(
          req.user._id,
          { $inc: { walletBalance: tx.amount } },
          { new: true }
        ).select('walletBalance');
        claimed.balanceAfter = Math.round(Number(updatedUser?.walletBalance || 0) * 100) / 100;
        await claimed.save();

        // Passbook: real money entered the platform via the payment gateway.
        await createPaymentRecord({
          entryDate: new Date(),
          direction: 'credit',
          settlement: 'external',
          channel: tx.paymentMethod,
          purpose: 'wallet_topup',
          source: 'wallet',
          amount: tx.amount,
          referenceType: 'WalletTransaction',
          referenceId: tx._id,
          userId: req.user._id,
          userName: req.user.name || '',
          userEmail: req.user.email || '',
          userMobile: req.user.mobile || '',
          description: `Wallet top-up via ${String(tx.paymentMethod || '').toUpperCase()}`,
          dedupeKey: `wallet-topup:${tx._id}`,
          createdBy: req.user._id,
        });
      } else {
        updatedUser = await User.findById(req.user._id).select('walletBalance').lean();
      }

      return res.status(200).json({
        status: 'success',
        verified: true,
        paymentStatus: 'paid',
        walletBalance: Math.round(Number(updatedUser?.walletBalance || 0) * 100) / 100,
        data: claimed || tx,
      });
    }

    const clientReportedFailure = Boolean(req.body?.paymentFailed);
    if (verification.paymentStatus === 'failed' || clientReportedFailure) {
      tx.status = 'failed';
      tx.paymentDetails = verification.raw || {};
      tx.note = verification.failureReason || 'Wallet top-up payment failed';
      await tx.save();
      return res.status(200).json({
        status: 'success',
        verified: false,
        paymentStatus: 'failed',
        data: tx,
      });
    }

    tx.paymentDetails = verification.raw || {};
    await tx.save();
    return res.status(200).json({
      status: 'success',
      verified: false,
      paymentStatus: 'pending',
      data: tx,
    });
  } catch (error) {
    console.error('verifyTopup Error:', error);
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Failed to verify wallet top-up.',
    });
  }
};

/**
 * PUT /api/wallet/settings
 * Restricted to Super Admin & Admin: updates global wallet enabled/disabled setting.
 */
exports.updateGlobalWalletSettings = async (req, res) => {
  try {
    const walletEnabled = Boolean(req.body?.walletEnabled);

    const settings = (await SiteSetting.findOne()) || (await SiteSetting.create({}));
    settings.walletEnabled = walletEnabled;
    await settings.save();

    await PaymentGatewayConfig.findOneAndUpdate(
      { gatewayId: 'wallet' },
      {
        gatewayId: 'wallet',
        isEnabled: walletEnabled,
        updatedBy: req.user._id,
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      status: 'success',
      message: `Wallet ${walletEnabled ? 'enabled' : 'disabled'} globally.`,
      data: { walletEnabled },
    });
  } catch (error) {
    console.error('updateGlobalWalletSettings Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update wallet settings.' });
  }
};
