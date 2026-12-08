const express = require('express');
const router = express.Router();
const {
  getMyTickets,
  getManageTickets,
  getAssignableStaff,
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

// Admin & Super Admin ticket management routes (must precede /:id)
router.get('/manage', restrictTo('super_admin', 'admin'), getManageTickets);
router.get('/staff', restrictTo('super_admin', 'admin'), getAssignableStaff);

// Authenticated user tickets (own tickets + tickets assigned to user)
router.get('/', getMyTickets);
router.post('/', uploadTicketPhotosMiddleware, createTicket);

// Single ticket operations (access checked per ticket in controller)
router.get('/:id', getTicketById);
router.post('/:id/comments', uploadTicketPhotosMiddleware, addTicketComment);
router.patch('/:id/status', updateTicketStatus);
router.get('/:id/photos/:photoId', viewTicketPhoto);

// Admin & Super Admin only: assign/reassign & delete
router.patch('/:id/assign', restrictTo('super_admin', 'admin'), assignTicket);
router.delete('/:id', restrictTo('super_admin', 'admin'), deleteTicket);

module.exports = router;
