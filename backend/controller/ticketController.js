const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { UPLOADS_ROOT } = require('../middleware/uploadMiddleware');
const { sendNotification } = require('../utils/notificationService');

const VALID_CATEGORIES = [
  'general',
  'account_kyc',
  'orders_delivery',
  'payments_billing',
  'technical',
  'jurisdiction',
  'other',
];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_STATUSES = ['open', 'in_progress', 'waiting_on_user', 'resolved', 'closed'];
const ACTIVE_STATUSES = ['open', 'in_progress', 'waiting_on_user'];
const OLD_STATUSES = ['resolved', 'closed'];

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('[Ticket Photo Cleanup Warning]:', err.message);
  }
}

function cleanupUploadedFiles(files = []) {
  for (const f of files) {
    if (f?.path) safeUnlink(f.path);
  }
}

function removeStoredPhoto(relPath) {
  if (!relPath) return;
  const absPath = path.resolve(UPLOADS_ROOT, relPath);
  if (absPath.startsWith(UPLOADS_ROOT + path.sep)) {
    safeUnlink(absPath);
  }
}

function mapUploadedPhotos(files = []) {
  return (Array.isArray(files) ? files : []).map((f) => ({
    fileName: f.filename,
    originalName: f.originalname,
    mimeType: f.mimetype,
    size: f.size,
    filePath: path.relative(UPLOADS_ROOT, f.path).replace(/\\/g, '/'),
    uploadedAt: new Date(),
  }));
}

function getEffectiveActiveRole(req) {
  const clientRole = String(req.headers['x-active-role'] || '').trim();
  const userRoles = Array.isArray(req.user?.roles) ? req.user.roles : ['customer'];
  if (clientRole && userRoles.includes(clientRole)) {
    return clientRole;
  }
  return userRoles.includes('super_admin')
    ? 'super_admin'
    : userRoles.find((r) => r !== 'customer') || 'customer';
}

function isAdminPortalUser(req) {
  const activeRole = getEffectiveActiveRole(req);
  if (activeRole === 'customer') return false;
  const userRoles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  return (
    activeRole === 'super_admin' ||
    activeRole === 'admin' ||
    (!req.headers['x-active-role'] &&
      (userRoles.includes('super_admin') || userRoles.includes('admin')))
  );
}

function isSupportManager(req) {
  return getEffectiveActiveRole(req) === 'customer_support_manager';
}

/**
 * Staff members who can see internal notes and manage any ticket in the queue.
 * Support agents are deliberately excluded: they only handle tickets assigned to them.
 */
function isPortalStaff(req) {
  return isAdminPortalUser(req) || isSupportManager(req);
}

function canAccessTicket(req, ticket) {
  if (!req.user || !ticket) return false;
  if (isPortalStaff(req)) return true;

  const uid = String(req.user._id);
  const creatorId = String(ticket.createdBy?._id || ticket.createdBy || '');
  const assigneeId = String(ticket.assignedTo?._id || ticket.assignedTo || '');
  return uid === creatorId || (assigneeId && uid === assigneeId);
}

async function generateTicketNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const datePart = `${y}${m}${d}`;

  for (let i = 0; i < 6; i += 1) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `TKT-${datePart}-${rand}`;
    const exists = await Ticket.exists({ ticketNumber: candidate });
    if (!exists) return candidate;
  }
  return `TKT-${datePart}-${Date.now().toString().slice(-5)}`;
}

const POPULATE_SPEC = [
  { path: 'createdBy', select: 'name email mobile roles' },
  { path: 'assignedTo', select: 'name email mobile roles' },
  { path: 'assignedBy', select: 'name email' },
  { path: 'comments.author', select: 'name email roles' },
];

function sanitizeTicketForViewer(ticketDoc, req) {
  const obj = typeof ticketDoc.toObject === 'function' ? ticketDoc.toObject() : { ...ticketDoc };
  const isStaffViewer =
    isPortalStaff(req) ||
    (obj.assignedTo && String(obj.assignedTo._id || obj.assignedTo) === String(req.user._id));

  if (!isStaffViewer && Array.isArray(obj.comments)) {
    obj.comments = obj.comments.filter((c) => !c.isInternal);
  }
  return obj;
}

/**
 * Notify the whole support inbox (admins + support managers) about new tickets.
 * Support agents are notified when a ticket is assigned to them.
 */
async function notifySupportTeam(payload) {
  const staff = await User.find({
    isActive: true,
    roles: { $in: ['super_admin', 'admin', 'customer_support_manager'] },
  })
    .select('_id')
    .lean();

  return sendNotification({
    ...payload,
    recipients: staff.map((u) => u._id),
  });
}

/**
 * 1. Get Logged-in User's Tickets (and tickets assigned to them)
 * GET /api/tickets
 */
async function getMyTickets(req, res) {
  try {
    const userId = req.user._id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 15);
    const scope = String(req.query.scope || 'all').toLowerCase(); // all | my | assigned
    const bucket = String(req.query.bucket || 'all').toLowerCase(); // all | active | old
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const priorityFilter = String(req.query.priority || 'all').toLowerCase();
    const search = String(req.query.search || '').trim();

    let scopeCondition;
    if (scope === 'my') {
      scopeCondition = { createdBy: userId };
    } else if (scope === 'assigned') {
      scopeCondition = { assignedTo: userId };
    } else {
      scopeCondition = { $or: [{ createdBy: userId }, { assignedTo: userId }] };
    }

    const andConditions = [scopeCondition];

    if (bucket === 'active') {
      andConditions.push({ status: { $in: ACTIVE_STATUSES } });
    } else if (bucket === 'old') {
      andConditions.push({ status: { $in: OLD_STATUSES } });
    }

    if (statusFilter !== 'all' && VALID_STATUSES.includes(statusFilter)) {
      andConditions.push({ status: statusFilter });
    }

    if (priorityFilter !== 'all' && VALID_PRIORITIES.includes(priorityFilter)) {
      andConditions.push({ priority: priorityFilter });
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andConditions.push({
        $or: [{ ticketNumber: regex }, { subject: regex }, { description: regex }],
      });
    }

    const query = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
    const baseScope = { $or: [{ createdBy: userId }, { assignedTo: userId }] };

    const [total, ticketsDocs, totalAll, activeCount, oldCount, assignedCount] = await Promise.all([
      Ticket.countDocuments(query),
      Ticket.find(query)
        .populate(POPULATE_SPEC)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Ticket.countDocuments(baseScope),
      Ticket.countDocuments({ $and: [baseScope, { status: { $in: ACTIVE_STATUSES } }] }),
      Ticket.countDocuments({ $and: [baseScope, { status: { $in: OLD_STATUSES } }] }),
      Ticket.countDocuments({ assignedTo: userId }),
    ]);

    const tickets = ticketsDocs.map((t) => sanitizeTicketForViewer(t, req));

    return res.status(200).json({
      status: 'success',
      data: {
        tickets,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
        counts: {
          totalAll,
          active: activeCount,
          old: oldCount,
          assigned: assignedCount,
        },
      },
    });
  } catch (error) {
    console.error('[Get My Tickets Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch tickets',
    });
  }
}

/**
 * 2. Admin / Super Admin: Manage All Users' Tickets
 * GET /api/tickets/manage
 */
async function getManageTickets(req, res) {
  try {
    const role = getEffectiveActiveRole(req);
    const isAgent = role === 'customer_support_agent';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 15);
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const priorityFilter = String(req.query.priority || 'all').toLowerCase();
    const assignedFilter = String(req.query.assigned || 'all').trim();
    const search = String(req.query.search || '').trim();

    const andConditions = [];

    // Agents only ever work through the tickets assigned to them.
    if (isAgent) {
      andConditions.push({ assignedTo: req.user._id });
    }

    if (statusFilter === 'active') {
      andConditions.push({ status: { $in: ACTIVE_STATUSES } });
    } else if (statusFilter === 'old') {
      andConditions.push({ status: { $in: OLD_STATUSES } });
    } else if (statusFilter !== 'all' && VALID_STATUSES.includes(statusFilter)) {
      andConditions.push({ status: statusFilter });
    }

    if (priorityFilter !== 'all' && VALID_PRIORITIES.includes(priorityFilter)) {
      andConditions.push({ priority: priorityFilter });
    }

    if (!isAgent) {
      if (assignedFilter === 'unassigned') {
        andConditions.push({ assignedTo: null });
      } else if (assignedFilter === 'assigned') {
        andConditions.push({ assignedTo: { $ne: null } });
      } else if (assignedFilter === 'me') {
        andConditions.push({ assignedTo: req.user._id });
      } else if (assignedFilter !== 'all' && mongoose.Types.ObjectId.isValid(assignedFilter)) {
        andConditions.push({ assignedTo: assignedFilter });
      }
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }, { mobile: regex }],
      })
        .select('_id')
        .lean();
      const matchingUserIds = matchingUsers.map((u) => u._id);

      andConditions.push({
        $or: [
          { ticketNumber: regex },
          { subject: regex },
          { description: regex },
          ...(matchingUserIds.length > 0 ? [{ createdBy: { $in: matchingUserIds } }] : []),
        ],
      });
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};

    // Agents see their own queue in the KPI strip; managers/admins see the whole desk.
    const statsScope = isAgent ? { assignedTo: req.user._id } : {};

    const [
      total,
      ticketsDocs,
      totalAll,
      openCount,
      inProgressCount,
      waitingCount,
      resolvedCount,
      closedCount,
      unassignedCount,
      assignedActiveCount,
      urgentActiveCount,
    ] = await Promise.all([
      Ticket.countDocuments(query),
      Ticket.find(query)
        .populate(POPULATE_SPEC)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Ticket.countDocuments(statsScope),
      Ticket.countDocuments({ ...statsScope, status: 'open' }),
      Ticket.countDocuments({ ...statsScope, status: 'in_progress' }),
      Ticket.countDocuments({ ...statsScope, status: 'waiting_on_user' }),
      Ticket.countDocuments({ ...statsScope, status: 'resolved' }),
      Ticket.countDocuments({ ...statsScope, status: 'closed' }),
      Ticket.countDocuments({ assignedTo: null, status: { $in: ACTIVE_STATUSES } }),
      Ticket.countDocuments({ assignedTo: req.user._id, status: { $in: ACTIVE_STATUSES } }),
      Ticket.countDocuments({
        ...statsScope,
        status: { $in: ACTIVE_STATUSES },
        priority: { $in: ['high', 'urgent'] },
      }),
    ]);

    const tickets = ticketsDocs.map((t) => sanitizeTicketForViewer(t, req));

    return res.status(200).json({
      status: 'success',
      data: {
        tickets,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
        stats: {
          totalAll,
          open: openCount,
          inProgress: inProgressCount,
          waitingOnUser: waitingCount,
          resolved: resolvedCount,
          closed: closedCount,
          unassigned: unassignedCount,
          assignedToMe: assignedActiveCount,
          resolvedByMe: resolvedCount + closedCount,
          urgentActive: urgentActiveCount,
          scope: isAgent ? 'agent' : 'team',
        },
      },
    });
  } catch (error) {
    console.error('[Get Manage Tickets Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch managed tickets',
    });
  }
}

/**
 * 3. Get assignable staff list.
 * GET /api/tickets/staff
 *
 * Support agents may only escalate tickets to a Customer Support Manager.
 * Managers and admins can assign to any active staff member.
 */
async function getAssignableStaff(req, res) {
  try {
    const role = getEffectiveActiveRole(req);
    const isAgent = role === 'customer_support_agent';

    const filter = isAgent
      ? { isActive: true, roles: 'customer_support_manager' }
      : { isActive: true, roles: { $elemMatch: { $ne: 'customer' } } };

    const staff = await User.find(filter)
      .select('name email mobile roles')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      data: { staff },
    });
  } catch (error) {
    console.error('[Get Assignable Staff Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to fetch staff list',
    });
  }
}

/**
 * 3b. Support desk overview stats for the operations overview page.
 * GET /api/tickets/overview
 */
async function getTicketOverview(req, res) {
  try {
    const role = getEffectiveActiveRole(req);
    const isAgent = role === 'customer_support_agent';
    const uid = req.user._id;
    const activeFilter = { status: { $in: ACTIVE_STATUSES } };

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalAll,
      activeAll,
      openAll,
      inProgressAll,
      waitingAll,
      resolvedAll,
      closedAll,
      unassignedAll,
      urgentAll,
      assignedActive,
      mineOpen,
      mineInProgress,
      mineWaiting,
      mineResolved,
      mineClosed,
      mineUrgent,
      resolvedToday,
    ] = await Promise.all([
      Ticket.countDocuments({}),
      Ticket.countDocuments(activeFilter),
      Ticket.countDocuments({ status: 'open' }),
      Ticket.countDocuments({ status: 'in_progress' }),
      Ticket.countDocuments({ status: 'waiting_on_user' }),
      Ticket.countDocuments({ status: 'resolved' }),
      Ticket.countDocuments({ status: 'closed' }),
      Ticket.countDocuments({ ...activeFilter, assignedTo: null }),
      Ticket.countDocuments({ ...activeFilter, priority: { $in: ['high', 'urgent'] } }),
      Ticket.countDocuments({ ...activeFilter, assignedTo: uid }),
      Ticket.countDocuments({ assignedTo: uid, status: 'open' }),
      Ticket.countDocuments({ assignedTo: uid, status: 'in_progress' }),
      Ticket.countDocuments({ assignedTo: uid, status: 'waiting_on_user' }),
      Ticket.countDocuments({ assignedTo: uid, status: 'resolved' }),
      Ticket.countDocuments({ assignedTo: uid, status: 'closed' }),
      Ticket.countDocuments({ ...activeFilter, assignedTo: uid, priority: { $in: ['high', 'urgent'] } }),
      Ticket.countDocuments({
        assignedTo: uid,
        status: { $in: OLD_STATUSES },
        resolvedAt: { $gte: startOfToday },
      }),
    ]);

    const recentFilter = isAgent
      ? { assignedTo: uid, ...activeFilter }
      : { ...activeFilter, assignedTo: null };
    const recentDocs = await Ticket.find(recentFilter)
      .populate(POPULATE_SPEC)
      .sort({ updatedAt: -1 })
      .limit(5);
    const recent = recentDocs.map((t) => sanitizeTicketForViewer(t, req));

    return res.status(200).json({
      status: 'success',
      data: {
        scope: isAgent ? 'agent' : 'team',
        stats: {
          totalAll,
          active: activeAll,
          open: openAll,
          inProgress: inProgressAll,
          waitingOnUser: waitingAll,
          resolved: resolvedAll,
          closed: closedAll,
          unassigned: unassignedAll,
          urgentActive: urgentAll,
          // Personal queue
          assignedActive,
          assignedOpen: mineOpen,
          assignedInProgress: mineInProgress,
          assignedWaiting: mineWaiting,
          resolvedByMe: mineResolved + mineClosed,
          resolvedToday,
          assignedUrgent: mineUrgent,
        },
        recent,
      },
    });
  } catch (error) {
    console.error('[Get Ticket Overview Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to load support overview',
    });
  }
}

/**
 * 4. Create a New Support Ticket (with optional photos)
 * POST /api/tickets
 */
async function createTicket(req, res) {
  try {
    const subject = String(req.body.subject || '').trim();
    const description = String(req.body.description || '').trim();
    const rawCategory = String(req.body.category || 'general').trim().toLowerCase();
    const rawPriority = String(req.body.priority || 'medium').trim().toLowerCase();

    if (!subject || !description) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({
        status: 'fail',
        message: 'Ticket subject and description are required',
      });
    }

    const category = VALID_CATEGORIES.includes(rawCategory) ? rawCategory : 'general';
    const priority = VALID_PRIORITIES.includes(rawPriority) ? rawPriority : 'medium';
    const ticketNumber = await generateTicketNumber();
    const photos = mapUploadedPhotos(req.files);

    const created = await Ticket.create({
      ticketNumber,
      subject,
      description,
      category,
      priority,
      status: 'open',
      createdBy: req.user._id,
      createdByRole: getEffectiveActiveRole(req),
      photos,
      comments: [],
    });

    const populated = await Ticket.findById(created._id).populate(POPULATE_SPEC);

    try {
      await notifySupportTeam({
        actorId: req.user._id,
        type: 'ticket_created',
        title: `New Support Ticket ${ticketNumber}`,
        message: `${req.user.name || 'A user'} created ticket: "${subject}"`,
        entityType: 'ticket',
        entityId: created._id,
        actionUrl: `/dashboard#manage_tickets:${created._id}`,
        metadata: {
          ticketId: String(created._id),
          ticketNumber,
          targetMenu: 'manage_tickets',
        },
      });
    } catch (notifyErr) {
      console.error('[Ticket Create Notify Warning]:', notifyErr.message);
    }

    return res.status(201).json({
      status: 'success',
      message: `Support ticket ${ticketNumber} created successfully`,
      data: { ticket: populated },
    });
  } catch (error) {
    cleanupUploadedFiles(req.files);
    console.error('[Create Ticket Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create ticket',
    });
  }
}

/**
 * 5. Get Single Ticket Details
 * GET /api/tickets/:id
 */
async function getTicketById(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id).populate(POPULATE_SPEC);
    if (!ticket) {
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    if (!canAccessTicket(req, ticket)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You do not have permission to view this ticket',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { ticket: sanitizeTicketForViewer(ticket, req) },
    });
  } catch (error) {
    console.error('[Get Ticket By ID Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to load ticket details',
    });
  }
}

/**
 * 6. Add Comment (with optional photos) to Ticket
 * POST /api/tickets/:id/comments
 */
async function addTicketComment(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      cleanupUploadedFiles(req.files);
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    if (!canAccessTicket(req, ticket)) {
      cleanupUploadedFiles(req.files);
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You cannot comment on this ticket',
      });
    }

    const message = String(req.body.message || '').trim();
    const photos = mapUploadedPhotos(req.files);
    if (!message && photos.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please enter a comment message or attach at least one photo',
      });
    }

    const isStaffViewer =
      isPortalStaff(req) ||
      (ticket.assignedTo && String(ticket.assignedTo) === String(req.user._id));
    const isInternal =
      isStaffViewer && (req.body.isInternal === true || req.body.isInternal === 'true');

    ticket.comments.push({
      author: req.user._id,
      authorRole: getEffectiveActiveRole(req),
      message,
      isInternal,
      isSystemEvent: false,
      photos,
    });

    // If ticket was waiting on user and creator replies publicly, move back to open/in_progress
    if (
      !isInternal &&
      String(ticket.createdBy) === String(req.user._id) &&
      ticket.status === 'waiting_on_user'
    ) {
      ticket.status = ticket.assignedTo ? 'in_progress' : 'open';
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id).populate(POPULATE_SPEC);

    try {
      const commentRecipients = isInternal
        ? [ticket.assignedTo]
        : [ticket.createdBy, ticket.assignedTo];
      const preview = message ? `: "${message.slice(0, 120)}${message.length > 120 ? '...' : ''}"` : ' (attached photo)';
      await sendNotification({
        recipients: commentRecipients,
        actorId: req.user._id,
        type: 'ticket_commented',
        title: `${isInternal ? 'Internal Note' : 'New Comment'} on ${ticket.ticketNumber}`,
        message: `${req.user.name || 'Someone'} commented on "${ticket.subject}"${preview}`,
        entityType: 'ticket',
        entityId: ticket._id,
        actionUrl: `/dashboard#support_tickets:${ticket._id}`,
        metadata: {
          ticketId: String(ticket._id),
          ticketNumber: ticket.ticketNumber,
          isInternal,
          targetMenu: 'support_tickets',
        },
      });
    } catch (notifyErr) {
      console.error('[Ticket Comment Notify Warning]:', notifyErr.message);
    }

    return res.status(201).json({
      status: 'success',
      message: isInternal ? 'Internal note added' : 'Reply posted successfully',
      data: { ticket: sanitizeTicketForViewer(populated, req) },
    });
  } catch (error) {
    cleanupUploadedFiles(req.files);
    console.error('[Add Ticket Comment Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to add comment',
    });
  }
}

/**
 * 7. Update Ticket Status (and optionally Priority)
 * PATCH /api/tickets/:id/status
 */
async function updateTicketStatus(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    if (!canAccessTicket(req, ticket)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You cannot update this ticket status',
      });
    }

    const nextStatus = String(req.body.status || '').trim().toLowerCase();
    const nextPriority = req.body.priority
      ? String(req.body.priority).trim().toLowerCase()
      : null;

    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid ticket status',
      });
    }

    const isStaffManager =
      isPortalStaff(req) ||
      (ticket.assignedTo && String(ticket.assignedTo) === String(req.user._id));

    // Ticket creators (non-staff) may only close or reopen their own ticket
    if (!isStaffManager && !['closed', 'open'].includes(nextStatus)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Only support admins or assigned staff can set this status',
      });
    }

    const prevStatus = ticket.status;
    const changes = [];

    if (prevStatus !== nextStatus) {
      ticket.status = nextStatus;
      if (nextStatus === 'resolved') ticket.resolvedAt = new Date();
      if (nextStatus === 'closed') ticket.closedAt = new Date();
      if (nextStatus === 'open') {
        ticket.resolvedAt = null;
        ticket.closedAt = null;
      }
      changes.push(
        `Status changed from "${prevStatus.replace(/_/g, ' ')}" to "${nextStatus.replace(/_/g, ' ')}"`
      );
    }

    if (nextPriority && isStaffManager && VALID_PRIORITIES.includes(nextPriority) && ticket.priority !== nextPriority) {
      const prevPriority = ticket.priority;
      ticket.priority = nextPriority;
      changes.push(`Priority changed from "${prevPriority}" to "${nextPriority}"`);
    }

    if (changes.length > 0) {
      ticket.comments.push({
        author: req.user._id,
        authorRole: getEffectiveActiveRole(req),
        message: changes.join(' • '),
        isInternal: false,
        isSystemEvent: true,
        photos: [],
      });
      await ticket.save();

      try {
        await sendNotification({
          recipients: [ticket.createdBy, ticket.assignedTo],
          actorId: req.user._id,
          type: 'ticket_updated',
          title: `Ticket ${ticket.ticketNumber} Updated`,
          message: `${req.user.name || 'Support'}: ${changes.join(' • ')}`,
          entityType: 'ticket',
          entityId: ticket._id,
          actionUrl: `/dashboard#support_tickets:${ticket._id}`,
          metadata: {
            ticketId: String(ticket._id),
            ticketNumber: ticket.ticketNumber,
            status: ticket.status,
            priority: ticket.priority,
            targetMenu: 'support_tickets',
          },
        });
      } catch (notifyErr) {
        console.error('[Ticket Status Notify Warning]:', notifyErr.message);
      }
    }

    const populated = await Ticket.findById(ticket._id).populate(POPULATE_SPEC);

    return res.status(200).json({
      status: 'success',
      message: 'Ticket updated successfully',
      data: { ticket: sanitizeTicketForViewer(populated, req) },
    });
  } catch (error) {
    console.error('[Update Ticket Status Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update ticket status',
    });
  }
}

/**
 * 8. Admin / Super Admin: Assign or Reassign Ticket
 * PATCH /api/tickets/:id/assign
 */
async function assignTicket(req, res) {
  try {
    const role = getEffectiveActiveRole(req);
    const isAgent = role === 'customer_support_agent';
    const canAssignAny = isAdminPortalUser(req) || role === 'customer_support_manager';

    if (!isAgent && !canAssignAny) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You cannot assign tickets',
      });
    }

    const ticket = await Ticket.findById(req.params.id).populate('assignedTo', 'name email');
    if (!ticket) {
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    const assignedToId = req.body.assignedTo ? String(req.body.assignedTo).trim() : '';
    const escalationNote = String(req.body.note || '').trim();
    const prevAssigneeId = ticket.assignedTo?._id || ticket.assignedTo || null;
    const prevAssigneeName = ticket.assignedTo?.name || '';
    let assigneeObj = null;

    if (isAgent) {
      const isAssignedToMe =
        ticket.assignedTo &&
        String(ticket.assignedTo._id || ticket.assignedTo) === String(req.user._id);
      if (!isAssignedToMe) {
        return res.status(403).json({
          status: 'fail',
          message: 'Access denied: You can only reassign tickets assigned to you',
        });
      }
      if (!assignedToId) {
        return res.status(400).json({
          status: 'fail',
          message: 'Support agents cannot unassign tickets',
        });
      }
      if (!escalationNote) {
        return res.status(400).json({
          status: 'fail',
          message: 'An escalation note is required when assigning the ticket to a manager',
        });
      }
    }

    if (!assignedToId) {
      ticket.assignedTo = null;
      ticket.assignedBy = req.user._id;
      ticket.assignedAt = new Date();
      ticket.comments.push({
        author: req.user._id,
        authorRole: role,
        message: prevAssigneeName
          ? `Ticket unassigned (previously assigned to ${prevAssigneeName})`
          : 'Ticket unassigned',
        isInternal: false,
        isSystemEvent: true,
        photos: [],
      });
    } else {
      if (!mongoose.Types.ObjectId.isValid(assignedToId)) {
        return res.status(400).json({ status: 'fail', message: 'Invalid assignee user ID' });
      }
      const assignee = await User.findById(assignedToId).select('name email isActive roles');
      if (!assignee || !assignee.isActive) {
        return res.status(404).json({
          status: 'fail',
          message: 'Selected staff member was not found or is inactive',
        });
      }

      if (isAgent && !(assignee.roles || []).includes('customer_support_manager')) {
        return res.status(400).json({
          status: 'fail',
          message: 'Support agents can only assign tickets to a Customer Support Manager',
        });
      }

      assigneeObj = assignee;
      const wasAssigned = Boolean(ticket.assignedTo);
      ticket.assignedTo = assignee._id;
      ticket.assignedBy = req.user._id;
      ticket.assignedAt = new Date();
      if (ticket.status === 'open') {
        ticket.status = 'in_progress';
      }

      ticket.comments.push({
        author: req.user._id,
        authorRole: role,
        message: isAgent
          ? `Escalated to ${assignee.name}${escalationNote ? `: ${escalationNote}` : ''}`
          : wasAssigned
            ? `Ticket reassigned from ${prevAssigneeName || 'previous agent'} to ${assignee.name}`
            : `Ticket assigned to ${assignee.name}`,
        // Agent escalations are internal staff messages, not customer-visible updates.
        isInternal: isAgent,
        isSystemEvent: true,
        photos: [],
      });
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id).populate(POPULATE_SPEC);

    try {
      if (assigneeObj) {
        await sendNotification({
          recipients: [assigneeObj._id],
          actorId: req.user._id,
          type: 'ticket_assigned',
          title: `Ticket ${ticket.ticketNumber} ${isAgent ? 'Escalated to You' : 'Assigned to You'}`,
          message: isAgent
            ? `${req.user.name || 'Support Agent'} escalated "${ticket.subject}" to you: ${escalationNote}`
            : `${req.user.name || 'Admin'} assigned "${ticket.subject}" to you.`,
          entityType: 'ticket',
          entityId: ticket._id,
          actionUrl: `/dashboard#support_tickets:${ticket._id}`,
          metadata: {
            ticketId: String(ticket._id),
            ticketNumber: ticket.ticketNumber,
            targetMenu: 'support_tickets',
          },
        });

        if (!isAgent && String(ticket.createdBy) !== String(assigneeObj._id)) {
          await sendNotification({
            recipients: [ticket.createdBy],
            actorId: req.user._id,
            type: 'ticket_updated',
            title: `Ticket ${ticket.ticketNumber} Assigned`,
            message: `${req.user.name || 'Admin'} assigned your ticket to ${assigneeObj.name}.`,
            entityType: 'ticket',
            entityId: ticket._id,
            actionUrl: `/dashboard#support_tickets:${ticket._id}`,
            metadata: {
              ticketId: String(ticket._id),
              ticketNumber: ticket.ticketNumber,
              targetMenu: 'support_tickets',
            },
          });
        }
      } else {
        await sendNotification({
          recipients: [ticket.createdBy, prevAssigneeId],
          actorId: req.user._id,
          type: 'ticket_updated',
          title: `Ticket ${ticket.ticketNumber} Unassigned`,
          message: `${req.user.name || 'Admin'} unassigned ticket "${ticket.subject}".`,
          entityType: 'ticket',
          entityId: ticket._id,
          actionUrl: `/dashboard#support_tickets:${ticket._id}`,
          metadata: {
            ticketId: String(ticket._id),
            ticketNumber: ticket.ticketNumber,
            targetMenu: 'support_tickets',
          },
        });
      }
    } catch (notifyErr) {
      console.error('[Ticket Assign Notify Warning]:', notifyErr.message);
    }

    return res.status(200).json({
      status: 'success',
      message: assignedToId ? 'Ticket assigned successfully' : 'Ticket unassigned',
      data: { ticket: sanitizeTicketForViewer(populated, req) },
    });
  } catch (error) {
    console.error('[Assign Ticket Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to assign ticket',
    });
  }
}

/**
 * 9. Admin / Super Admin: Delete Ticket
 * DELETE /api/tickets/:id
 */
async function deleteTicket(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    // Clean up ticket and comment photos from disk
    for (const p of ticket.photos || []) {
      removeStoredPhoto(p.filePath);
    }
    for (const c of ticket.comments || []) {
      for (const p of c.photos || []) {
        removeStoredPhoto(p.filePath);
      }
    }

    await Ticket.deleteOne({ _id: ticket._id });

    return res.status(200).json({
      status: 'success',
      message: `Ticket ${ticket.ticketNumber} deleted permanently`,
      data: { id: ticket._id },
    });
  } catch (error) {
    console.error('[Delete Ticket Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to delete ticket',
    });
  }
}

/**
 * 10. View Protected Ticket or Comment Photo
 * GET /api/tickets/:id/photos/:photoId
 */
async function viewTicketPhoto(req, res) {
  try {
    const { id, photoId } = req.params;
    const ticket = await Ticket.findById(id);
    if (!ticket) {
      return res.status(404).json({ status: 'fail', message: 'Ticket not found' });
    }

    if (!canAccessTicket(req, ticket)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Access denied: You cannot view photos for this ticket',
      });
    }

    let foundPhoto = (ticket.photos || []).id(photoId);
    let isInternalPhoto = false;

    if (!foundPhoto) {
      for (const c of ticket.comments || []) {
        const match = (c.photos || []).id(photoId);
        if (match) {
          foundPhoto = match;
          isInternalPhoto = Boolean(c.isInternal);
          break;
        }
      }
    }

    const isStaffViewer =
      isPortalStaff(req) ||
      (ticket.assignedTo && String(ticket.assignedTo) === String(req.user._id));

    if (!foundPhoto || (isInternalPhoto && !isStaffViewer)) {
      return res.status(404).json({ status: 'fail', message: 'Photo not found' });
    }

    const absPath = path.resolve(UPLOADS_ROOT, foundPhoto.filePath);
    if (!absPath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(absPath)) {
      return res.status(404).json({ status: 'fail', message: 'Photo file missing on server' });
    }

    res.setHeader('Content-Type', foundPhoto.mimeType || 'image/jpeg');
    return res.sendFile(absPath);
  } catch (error) {
    console.error('[View Ticket Photo Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to retrieve ticket photo',
    });
  }
}

module.exports = {
  getMyTickets,
  getManageTickets,
  getAssignableStaff,
  getTicketOverview,
  createTicket,
  getTicketById,
  addTicketComment,
  updateTicketStatus,
  assignTicket,
  deleteTicket,
  viewTicketPhoto,
};
