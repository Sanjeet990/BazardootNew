const SiteSetting = require('../models/SiteSetting');

/**
 * Helper to ensure a single SiteSetting document always exists
 */
async function getOrCreateSettings() {
  let settings = await SiteSetting.findOne();
  if (!settings) {
    settings = await SiteSetting.create({});
  }
  return settings;
}

/**
 * GET /api/site-settings
 * Public endpoint to fetch site contact details and about us info
 */
exports.getSiteSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    return res.status(200).json({
      status: 'success',
      data: settings,
    });
  } catch (error) {
    console.error('getSiteSettings Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve site settings.',
    });
  }
};

/**
 * PUT /api/site-settings/contact
 * Restricted to Super Admin & Admin
 * Updates general contact details & optional department contacts
 */
exports.updateContactDetails = async (req, res) => {
  try {
    const { phone, email, address, departments } = req.body;

    const settings = await getOrCreateSettings();

    settings.contactDetails = {
      phone: phone !== undefined ? String(phone).trim() : settings.contactDetails.phone,
      email: email !== undefined ? String(email).trim().toLowerCase() : settings.contactDetails.email,
      address: address !== undefined ? String(address).trim() : settings.contactDetails.address,
      departments: Array.isArray(departments)
        ? departments.map((d) => ({
            id: d.id || new Date().getTime().toString(),
            name: String(d.name || '').trim(),
            phone: String(d.phone || '').trim(),
            email: String(d.email || '').trim().toLowerCase(),
          })).filter((d) => d.name.length > 0)
        : settings.contactDetails.departments,
    };

    await settings.save();

    return res.status(200).json({
      status: 'success',
      message: 'Contact details updated successfully.',
      data: settings.contactDetails,
    });
  } catch (error) {
    console.error('updateContactDetails Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update contact details.',
    });
  }
};

/**
 * Helper to update a rich-text site page section (About Us, Privacy Policy, Return Policy, Refund Policy)
 */
function createPageUpdater(fieldKey, label) {
  return async (req, res) => {
    try {
      const { title, content } = req.body;
      const settings = await getOrCreateSettings();
      const current = settings[fieldKey] || {};

      settings[fieldKey] = {
        title: title !== undefined ? String(title).trim() : current.title,
        content: content !== undefined ? String(content) : current.content,
        updatedAt: new Date(),
      };

      await settings.save();

      return res.status(200).json({
        status: 'success',
        message: `${label} drafted and saved successfully.`,
        data: settings[fieldKey],
      });
    } catch (error) {
      console.error(`update ${fieldKey} Error:`, error);
      return res.status(500).json({
        status: 'error',
        message: `Failed to update ${label} content.`,
      });
    }
  };
}

/**
 * PUT /api/site-settings/about
 * Restricted to Super Admin & Admin
 */
exports.updateAboutUs = createPageUpdater('aboutUs', 'About Us');

/**
 * PUT /api/site-settings/privacy-policy
 * Restricted to Super Admin & Admin
 */
exports.updatePrivacyPolicy = createPageUpdater('privacyPolicy', 'Privacy Policy');

/**
 * PUT /api/site-settings/return-policy
 * Restricted to Super Admin & Admin
 */
exports.updateReturnPolicy = createPageUpdater('returnPolicy', 'Return Policy');

/**
 * PUT /api/site-settings/refund-policy
 * Restricted to Super Admin & Admin
 */
exports.updateRefundPolicy = createPageUpdater('refundPolicy', 'Refund Policy');

/**
 * PUT /api/site-settings/footer
 * Restricted to Super Admin & Admin
 * Updates dynamic footer columns and links
 */
exports.updateFooterColumns = async (req, res) => {
  try {
    const { footerColumns } = req.body;
    if (!Array.isArray(footerColumns)) {
      return res.status(400).json({
        status: 'error',
        message: 'footerColumns must be an array.',
      });
    }

    const sanitized = footerColumns
      .map((col) => ({
        id: col.id || new Date().getTime().toString(),
        title: String(col.title || '').trim(),
        links: Array.isArray(col.links)
          ? col.links
              .map((lnk) => ({
                id: lnk.id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                label: String(lnk.label || '').trim(),
                type: lnk.type === 'external' ? 'external' : 'internal',
                target: String(lnk.target || '').trim(),
                openInNewTab: Boolean(lnk.openInNewTab),
              }))
              .filter((lnk) => lnk.label && lnk.target)
          : [],
      }))
      .filter((col) => col.title.length > 0);

    const settings = await getOrCreateSettings();
    settings.footerColumns = sanitized;
    await settings.save();

    return res.status(200).json({
      status: 'success',
      message: 'Footer layout saved successfully.',
      data: settings.footerColumns,
    });
  } catch (error) {
    console.error('updateFooterColumns Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update footer layout.',
    });
  }
};
