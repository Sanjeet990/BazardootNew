const fs = require('fs');
const path = require('path');
const PaymentGatewayConfig = require('../models/PaymentGatewayConfig');
const SiteSetting = require('../models/SiteSetting');
const { discoverGateways, getGatewayById, resolveLogoPath } = require('../paymentgateways');
const { getGlobalWalletEnabled, isWalletEnabledForUser } = require('../utils/walletHelper');

/**
 * PUBLIC / STOREFRONT: GET /api/payment-gateways/active
 * Returns enabled payment gateways (never exposes secrets).
 * Resolves per-user wallet override over global wallet setting.
 */
exports.getActiveGateways = async (req, res) => {
  try {
    const [discovered, configs, globalWalletEnabled] = await Promise.all([
      Promise.resolve(discoverGateways()),
      PaymentGatewayConfig.find({ isEnabled: true }).lean(),
      getGlobalWalletEnabled(),
    ]);
    const enabledMap = new Map(configs.map((c) => [c.gatewayId, c]));

    const activeList = discovered
      .filter((g) => {
        if (g.id === 'wallet') {
          if (!req.user) return false;
          return isWalletEnabledForUser(req.user, globalWalletEnabled);
        }
        return enabledMap.has(g.id);
      })
      .map((g) => {
        const cfg = enabledMap.get(g.id)?.config || {};
        return {
          id: g.id,
          name: g.meta.name,
          description: g.meta.description,
          type: g.meta.type || 'online',
          logoUrl: g.logoUrl || null,
          ...(g.id === 'cod'
            ? {
                limits: {
                  minOrderAmount: Math.max(0, Number(cfg.minOrderAmount || 0)),
                  maxOrderAmount: Math.max(0, Number(cfg.maxOrderAmount || 0)),
                },
              }
            : {}),
          ...(g.id === 'wallet'
            ? { walletBalance: Math.round(Number(req.user?.walletBalance || 0) * 100) / 100 }
            : {}),
        };
      });

    return res.status(200).json({ status: 'success', data: activeList });
  } catch (error) {
    console.error('getActiveGateways Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payment methods.' });
  }
};

/**
 * PUBLIC: GET /api/payment-gateways/:id/logo
 * Serves the PNG logo for a payment gateway (falls back to backend/paymentgateways/logo.png).
 */
exports.getGatewayLogo = async (req, res) => {
  try {
    const gatewayId = String(req.params.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const gw = gatewayId ? getGatewayById(gatewayId) : null;
    const gatewaysDir = path.join(__dirname, '..', 'paymentgateways');
    const logoPath = gw?.logoPath || resolveLogoPath(gatewaysDir, gatewayId);

    if (!logoPath || !fs.existsSync(logoPath)) {
      return res.status(404).json({ status: 'error', message: 'Payment gateway logo not found.' });
    }

    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(logoPath);
  } catch (error) {
    console.error('getGatewayLogo Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load gateway logo.' });
  }
};

/**
 * ADMIN / SUPER ADMIN: GET /api/payment-gateways
 * Returns all discovered gateway JSON schemas merged with saved DB config.
 */
exports.getAllGateways = async (req, res) => {
  try {
    const discovered = discoverGateways();
    const configs = await PaymentGatewayConfig.find({}).lean();
    const configMap = new Map(configs.map((c) => [c.gatewayId, c]));

    const list = discovered.map((g) => {
      const saved = configMap.get(g.id);
      return {
        id: g.id,
        name: g.meta.name,
        description: g.meta.description,
        type: g.meta.type || 'online',
        logoUrl: g.logoUrl || null,
        fields: Array.isArray(g.meta.fields) ? g.meta.fields : [],
        isEnabled: saved ? Boolean(saved.isEnabled) : false,
        config: saved?.config || {},
        updatedAt: saved?.updatedAt || null,
      };
    });

    return res.status(200).json({ status: 'success', data: list });
  } catch (error) {
    console.error('getAllGateways Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to load payment gateways.' });
  }
};

/**
 * ADMIN / SUPER ADMIN: PUT /api/payment-gateways/:id
 * Updates enabled status & configuration for a pluggable payment gateway.
 */
exports.updateGatewayConfig = async (req, res) => {
  try {
    const gatewayId = String(req.params.id || '').trim().toLowerCase();
    const discovered = discoverGateways();
    const target = discovered.find((g) => g.id === gatewayId);
    if (!target) {
      return res.status(404).json({ status: 'error', message: 'Payment gateway module not found.' });
    }

    const isEnabled = Boolean(req.body?.isEnabled);
    const incomingConfig = req.body?.config && typeof req.body.config === 'object' ? req.body.config : {};

    // Validate required fields when enabling
    if (isEnabled && Array.isArray(target.meta.fields)) {
      for (const field of target.meta.fields) {
        if (field.required) {
          const val = String(incomingConfig[field.key] ?? '').trim();
          if (!val) {
            return res.status(400).json({
              status: 'error',
              message: `${field.label || field.key} is required to enable ${target.meta.name}.`,
            });
          }
        }
      }
    }

    const updated = await PaymentGatewayConfig.findOneAndUpdate(
      { gatewayId },
      {
        gatewayId,
        isEnabled,
        config: incomingConfig,
        updatedBy: req.user._id,
      },
      { upsert: true, new: true }
    );

    if (gatewayId === 'wallet') {
      const settings = (await SiteSetting.findOne()) || (await SiteSetting.create({}));
      settings.walletEnabled = isEnabled;
      await settings.save();
    }

    return res.status(200).json({
      status: 'success',
      message: `${target.meta.name} configuration saved.`,
      data: updated,
    });
  } catch (error) {
    console.error('updateGatewayConfig Error:', error);
    return res.status(500).json({ status: 'error', message: 'Failed to update payment gateway configuration.' });
  }
};
