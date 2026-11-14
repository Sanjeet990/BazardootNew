const { validateToken, requireRoles } = require('./validateToken');

module.exports = {
  validateToken,
  protect: validateToken,
  requireRoles,
  restrictTo: requireRoles,
};
