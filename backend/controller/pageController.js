const mongoose = require('mongoose');
const Page = require('../models/Page');

// Slugs reserved by the storefront's built-in hash routes.
const RESERVED_SLUGS = new Set([
  'home',
  'categories',
  'cart',
  'profile',
  'login',
  'dashboard',
  'notifications',
  'contact',
  'about',
  'privacy-policy',
  'return-policy',
  'refund-policy',
  'banned',
  'page',
  'user-details',
  'regional-hub',
  'role-faqs',
  'role-videos',
  'shipping-mode',
]);

/**
 * Normalize a string into a URL-friendly slug.
 */
function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Resolve a unique slug, appending -2, -3 ... when needed.
 */
async function ensureUniqueSlug(desired, excludeId = null) {
  let base = slugify(desired);
  if (!base) base = `page-${Date.now()}`;
  if (RESERVED_SLUGS.has(base)) base = `${base}-page`;

  let candidate = base;
  let suffix = 2;

  while (true) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Page.exists(query);
    if (!exists) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

function normalizeStatus(value, fallback = 'draft') {
  return value === 'published' ? 'published' : value === 'draft' ? 'draft' : fallback;
}

/**
 * GET /api/pages
 * Restricted to Super Admin & Admin.
 * Supports pagination (?page=1&limit=15), server-side search (?search=...)
 * and status filter (?status=draft|published).
 */
exports.getPages = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();

    const filter = {};
    if (status === 'draft' || status === 'published') {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { slug: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total, publishedCount, draftCount] = await Promise.all([
      Page.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Page.countDocuments(filter),
      Page.countDocuments({ status: 'published' }),
      Page.countDocuments({ status: 'draft' }),
    ]);

    return res.status(200).json({
      status: 'success',
      data: items,
      summary: { published: publishedCount, draft: draftCount },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('getPages Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve pages.',
    });
  }
};

/**
 * GET /api/pages/:id
 * Restricted to Super Admin & Admin.
 */
exports.getPageById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    const page = await Page.findById(id);
    if (!page) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    return res.status(200).json({ status: 'success', data: page });
  } catch (error) {
    console.error('getPageById Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve the page.',
    });
  }
};

/**
 * POST /api/pages
 * Restricted to Super Admin & Admin.
 */
exports.createPage = async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ status: 'error', message: 'Page title is required.' });
    }

    const content = typeof req.body.content === 'string' ? req.body.content : '';
    const status = normalizeStatus(req.body.status);
    const slug = await ensureUniqueSlug(req.body.slug || title);

    const page = await Page.create({
      title,
      slug,
      content,
      status,
      publishedAt: status === 'published' ? new Date() : null,
      createdBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Page created successfully.',
      data: page,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        status: 'error',
        message: 'A page with this slug already exists. Please choose another slug.',
      });
    }
    console.error('createPage Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create the page.',
    });
  }
};

/**
 * PUT /api/pages/:id
 * Restricted to Super Admin & Admin.
 */
exports.updatePage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    const page = await Page.findById(id);
    if (!page) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    if (req.body.title !== undefined) {
      const title = String(req.body.title || '').trim();
      if (!title) {
        return res.status(400).json({ status: 'error', message: 'Page title is required.' });
      }
      page.title = title;
    }

    if (req.body.slug !== undefined) {
      const requested = slugify(req.body.slug);
      if (requested && requested !== page.slug) {
        page.slug = await ensureUniqueSlug(requested, page._id);
      }
    }

    if (req.body.content !== undefined) {
      page.content = typeof req.body.content === 'string' ? req.body.content : page.content;
    }

    if (req.body.status !== undefined) {
      const status = normalizeStatus(req.body.status, page.status);
      if (status !== page.status) {
        page.status = status;
        page.publishedAt = status === 'published' ? new Date() : null;
      }
    }

    page.updatedBy = req.user?._id || null;
    await page.save();

    return res.status(200).json({
      status: 'success',
      message: 'Page updated successfully.',
      data: page,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        status: 'error',
        message: 'A page with this slug already exists. Please choose another slug.',
      });
    }
    console.error('updatePage Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update the page.',
    });
  }
};

/**
 * Component helper for publish / unpublish endpoints.
 */
function createStatusUpdater(status, verb, pastTense) {
  return async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(404).json({ status: 'error', message: 'Page not found.' });
      }

      const page = await Page.findById(id);
      if (!page) {
        return res.status(404).json({ status: 'error', message: 'Page not found.' });
      }

      page.status = status;
      page.publishedAt = status === 'published' ? page.publishedAt || new Date() : null;
      page.updatedBy = req.user?._id || null;
      await page.save();

      return res.status(200).json({
        status: 'success',
        message: `"${page.title}" ${pastTense} successfully.`,
        data: page,
      });
    } catch (error) {
      console.error(`updatePageStatus (${status}) Error:`, error);
      return res.status(500).json({
        status: 'error',
        message: `Failed to ${verb} the page.`,
      });
    }
  };
}

/**
 * PUT /api/pages/:id/publish
 * Restricted to Super Admin & Admin.
 */
exports.publishPage = createStatusUpdater('published', 'publish', 'published');

/**
 * PUT /api/pages/:id/unpublish
 * Restricted to Super Admin & Admin.
 */
exports.unpublishPage = createStatusUpdater('draft', 'unpublish', 'unpublished');

/**
 * DELETE /api/pages/:id
 * Restricted to Super Admin & Admin.
 */
exports.deletePage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    const page = await Page.findByIdAndDelete(id);
    if (!page) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Page deleted successfully.',
    });
  } catch (error) {
    console.error('deletePage Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to delete the page.',
    });
  }
};

/**
 * GET /api/pages/public/:slug
 * Public endpoint. Published pages are exposed to everyone. Drafts are only
 * exposed to authenticated admins/super admins (draft preview), and never when
 * the request is explicitly operating in the customer portal context.
 */
exports.getPublishedPageBySlug = async (req, res) => {
  try {
    const slug = slugify(req.params.slug);
    if (!slug) {
      return res.status(400).json({ status: 'error', message: 'Invalid page slug.' });
    }

    const page = await Page.findOne({ slug }).select(
      'title slug content status publishedAt updatedAt createdAt'
    );

    if (!page) {
      return res.status(404).json({
        status: 'error',
        message: 'Page not found or not published yet.',
      });
    }

    const isDraft = page.status !== 'published';

    if (isDraft) {
      const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
      const isAdmin = roles.includes('super_admin') || roles.includes('admin');
      const isCustomerContext = req.headers['x-active-role'] === 'customer';
      if (!isAdmin || isCustomerContext) {
        return res.status(404).json({
          status: 'error',
          message: 'Page not found or not published yet.',
        });
      }
    }

    const payload = page.toObject();
    payload.isDraftPreview = isDraft;

    return res.status(200).json({ status: 'success', data: payload });
  } catch (error) {
    console.error('getPublishedPageBySlug Error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve the page.',
    });
  }
};
