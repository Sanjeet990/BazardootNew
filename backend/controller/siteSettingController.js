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
 * PUT /api/site-settings/about
 * Restricted to Super Admin & Admin
 * Updates "About Us" title and rich text HTML content
 */
exports.updateAboutUs = async (req, res) => {
  try {
    const { title, content } = req.body;

    const settings = await getOrCreateSettings();

    settings.aboutUs = {
      title: title !== undefined ? String(title).trim() : settings.aboutUs.title,
      content: content !== undefined ? String(content) : settings.aboutUs.content,
      updatedAt: new Date(),
    };

    await settings.save();

    return res.status(200).json({
      status: 'success',
      message: 'About Us drafted and saved successfully.',
      data: settings.aboutUs,
    });
  } catch (error) {
    console.error('updateAboutUs Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update About Us content.',
    });
  }
};
