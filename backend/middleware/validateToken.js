const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getAccessTokenSecret = () => process.env.JWT_ACCESS_SECRET || 'bd_default_access_secret_2026';

/**
 * Token Validation Middleware
 * 
 * Validates JWT access token from:
 * 1. Authorization: Bearer <token> (Used by mobile apps/Capacitor & API clients)
 * 2. bd_access_token HttpOnly cookie (Used by web browsers)
 * 
 * Verifies token signature, expiration, and ensures user exists and is active.
 * Injects req.user and req.tokenPayload into request.
 */
async function validateToken(req, res, next) {
  let token = null;

  // 1. Check Bearer token in Authorization header (filter out string literals "undefined" or "null")
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const candidate = req.headers.authorization.split(' ')[1];
    if (candidate && candidate !== 'undefined' && candidate !== 'null' && candidate.trim().length > 0) {
      token = candidate.trim();
    }
  }

  // 2. Fallback to HTTP-Only Cookie
  if (!token && req.cookies && req.cookies.bd_access_token) {
    const cookieCandidate = req.cookies.bd_access_token;
    if (cookieCandidate && cookieCandidate !== 'undefined' && cookieCandidate !== 'null') {
      token = cookieCandidate;
    }
  }

  if (!token) {
    return res.status(401).json({
      status: 'fail',
      code: 'AUTH_REQUIRED',
      message: 'Access denied. No authentication token provided.',
    });
  }

  try {
    const decoded = jwt.verify(token, getAccessTokenSecret());

    // Verify user exists and is active
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({
        status: 'fail',
        code: 'USER_NOT_FOUND',
        message: 'The user belonging to this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        status: 'fail',
        code: 'ACCOUNT_DEACTIVATED',
        message: 'This account has been deactivated. Please contact support.',
      });
    }

    req.user = user;
    req.tokenPayload = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'fail',
        code: 'TOKEN_EXPIRED',
        message: 'Access token has expired. Please refresh your session.',
      });
    }

    return res.status(401).json({
      status: 'fail',
      code: 'TOKEN_INVALID',
      message: 'Invalid access token. Authentication failed.',
    });
  }
}

/**
 * Role-Based Access Control (RBAC) middleware
 * Ensures user has at least one of the allowed roles (or is super_admin)
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.roles) {
      return res.status(403).json({
        status: 'fail',
        code: 'FORBIDDEN',
        message: 'Access denied: No role assigned.',
      });
    }

    const hasPermission = req.user.roles.some(
      (role) => allowedRoles.includes(role) || role === 'super_admin'
    );

    if (!hasPermission) {
      return res.status(403).json({
        status: 'fail',
        code: 'FORBIDDEN',
        message: 'Access denied: You lack sufficient permissions for this resource.',
      });
    }

    next();
  };
}

module.exports = {
  validateToken,
  requireRoles,
};
