const express = require('express');
const router = express.Router();
const {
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
} = require('../controller/ticketController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadTicketPhotosMiddleware } = require('../middleware/uploadMiddleware');

// All ticket routes require authentication
router.use(protect);

// Support desk roles: admins oversee everything, managers run the desk and
// agents work through the tickets assigned to them.
const TICKET_STAFF_ROLES = [
  'super_admin',
  'admin',
  'customer_support_manager',
  'customer_support_agent',
];

// Support desk management routes (must precede /:id)
router.get('/manage', restrictTo(...TICKET_STAFF_ROLES), getManageTickets);
router.get('/staff', restrictTo(...TICKET_STAFF_ROLES), getAssignableStaff);
router.get('/overview', restrictTo(...TICKET_STAFF_ROLES), getTicketOverview);

// Authenticated user tickets (own tickets + tickets assigned to user)
router.get('/', getMyTickets);
router.post('/', uploadTicketPhotosMiddleware, createTicket);

// Single ticket operations (access checked per ticket in controller)
router.get('/:id', getTicketById);
router.post('/:id/comments', uploadTicketPhotosMiddleware, addTicketComment);
router.patch('/:id/status', updateTicketStatus);
router.get('/:id/photos/:photoId', viewTicketPhoto);

// Support staff can assign/reassign (agents only escalate to managers; enforced in controller)
router.patch('/:id/assign', restrictTo(...TICKET_STAFF_ROLES), assignTicket);
// Deletion stays strictly with admins
router.delete('/:id', restrictTo('super_admin', 'admin'), deleteTicket);

module.exports = router;
