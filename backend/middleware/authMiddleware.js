const { validateToken, optionalValidateToken, requireRoles } = require('./validateToken');

module.exports = {
  validateToken,
  optionalValidateToken,
  protect: validateToken,
  requireRoles,
  restrictTo: requireRoles,
};
