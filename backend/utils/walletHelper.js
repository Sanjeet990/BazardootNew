const SiteSetting = require('../models/SiteSetting');
const PaymentGatewayConfig = require('../models/PaymentGatewayConfig');

/**
 * Resolves the global wallet enabled flag from SiteSetting / PaymentGatewayConfig.
 */
async function getGlobalWalletEnabled() {
  const [siteSetting, walletGw] = await Promise.all([
    SiteSetting.findOne().select('walletEnabled').lean(),
    PaymentGatewayConfig.findOne({ gatewayId: 'wallet' }).select('isEnabled').lean(),
  ]);
  if (siteSetting && typeof siteSetting.walletEnabled === 'boolean') {
    return siteSetting.walletEnabled;
  }
  if (walletGw && typeof walletGw.isEnabled === 'boolean') {
    return walletGw.isEnabled;
  }
  return true;
}

/**
 * Per-user preference takes precedence over global setting:
 * - user.walletEnabled === true  -> enabled even if global is disabled
 * - user.walletEnabled === false -> disabled even if global is enabled
 * - user.walletEnabled === null/undefined -> follows global setting
 */
function isWalletEnabledForUser(user, globalWalletEnabled) {
  if (user && typeof user.walletEnabled === 'boolean') {
    return user.walletEnabled;
  }
  return Boolean(globalWalletEnabled);
}

module.exports = {
  getGlobalWalletEnabled,
  isWalletEnabledForUser,
};
