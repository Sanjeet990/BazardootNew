const fs = require('fs');
const path = require('path');

/**
 * Resolves the logo PNG path for a gateway:
 * 1. backend/paymentgateways/<id>/logo.png
 * 2. backend/paymentgateways/<id>.png
 * 3. backend/paymentgateways/logo.png (shared fallback)
 */
function resolveLogoPath(dir, id) {
  const candidates = [
    path.join(dir, id, 'logo.png'),
    path.join(dir, `${id}.png`),
    path.join(dir, 'logo.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function firstExisting(paths) {
  return paths.find((p) => fs.existsSync(p)) || null;
}

/**
 * Discovers all pluggable payment gateways in backend/paymentgateways/
 * Primary folder convention: <id>/manifest.json + <id>/gateway.js + <id>/logo.png
 * Also supports legacy flat (<id>.json + <id>.js) layouts.
 */
function discoverGateways() {
  const dir = __dirname;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const gateways = [];
  const seenIds = new Set();

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const id = entry.name;
      const subDir = path.join(dir, id);
      const jsonPath = firstExisting([
        path.join(subDir, 'manifest.json'),
        path.join(subDir, `${id}.json`),
        path.join(subDir, 'config.json'),
      ]);
      const jsPath = firstExisting([
        path.join(subDir, 'gateway.js'),
        path.join(subDir, `${id}.js`),
        path.join(subDir, 'index.js'),
      ]);
      if (!jsonPath || !jsPath) continue;

      try {
        const meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        const handler = require(jsPath);
        const gwId = meta.id || id;
        const logoPath = resolveLogoPath(dir, gwId);
        gateways.push({
          id: gwId,
          meta,
          handler,
          logoPath,
          logoUrl: logoPath ? `/api/payment-gateways/${encodeURIComponent(gwId)}/logo` : null,
        });
        seenIds.add(gwId);
      } catch (err) {
        console.error(`Failed to load payment gateway "${id}":`, err.message);
      }
      continue;
    }

    if (!entry.name.endsWith('.json')) continue;
    const id = entry.name.slice(0, -5);
    const jsonPath = path.join(dir, entry.name);
    const jsPath = path.join(dir, `${id}.js`);
    if (!fs.existsSync(jsPath)) continue;

    try {
      const meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const handler = require(jsPath);
      const gwId = meta.id || id;
      if (seenIds.has(gwId)) continue;
      const logoPath = resolveLogoPath(dir, gwId);
      gateways.push({
        id: gwId,
        meta,
        handler,
        logoPath,
        logoUrl: logoPath ? `/api/payment-gateways/${encodeURIComponent(gwId)}/logo` : null,
      });
      seenIds.add(gwId);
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
  resolveLogoPath,
};
