const fs = require('fs');
const path = require('path');

/**
 * Discovers all pluggable payment gateways in backend/paymentgateways/*.json + *.js
 */
function discoverGateways() {
  const dir = __dirname;
  const files = fs.readdirSync(dir);
  const gateways = [];

  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const id = file.slice(0, -5);
    const jsonPath = path.join(dir, file);
    const jsPath = path.join(dir, `${id}.js`);
    if (!fs.existsSync(jsPath)) continue;

    try {
      const meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const handler = require(jsPath);
      gateways.push({
        id: meta.id || id,
        meta,
        handler,
      });
    } catch (err) {
      console.error(`Failed to load payment gateway "${id}":`, err.message);
    }
  }

  return gateways;
}

function getGatewayById(gatewayId) {
  const all = discoverGateways();
  return all.find((g) => g.id === String(gatewayId || '').trim().toLowerCase()) || null;
}

module.exports = {
  discoverGateways,
  getGatewayById,
};
