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
        code: 'ACCOUNT_BANNED',
        message: "You're banned. Contact the customer support to get unbanned.",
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
 * Ensures user has at least one of the allowed roles (or is super_admin).
 * Enforces Zero Trust: Validates against client's X-Active-Role when provided.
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

    // Determine the active role context (from header X-Active-Role or fallback to user's roles)
    const clientActiveRole = req.headers['x-active-role'];
    const activeRole = (clientActiveRole && req.user.roles.includes(clientActiveRole))
      ? clientActiveRole
      : null;

    // Strict RBAC: If client is operating under 'customer' role, administrative endpoints are strictly forbidden!
    if (activeRole === 'customer' && !allowedRoles.includes('customer')) {
      return res.status(403).json({
        status: 'fail',
        code: 'FORBIDDEN',
        message: 'Access denied: Customer portal cannot access administrative resources.',
      });
    }

    const effectiveRole = activeRole || (req.user.roles.includes('super_admin') ? 'super_admin' : req.user.roles[0]);

    const hasPermission = allowedRoles.includes('*') ||
      effectiveRole === 'super_admin' ||
      allowedRoles.includes(effectiveRole) ||
      (!activeRole && req.user.roles.includes('super_admin'));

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

/**
 * Optional token validation.
 * Attaches req.user when a valid token/cookie is present, but never blocks
 * anonymous access. Used by public read-only routes that want to grant
 * extra visibility (e.g. draft previews) to authenticated admins.
 */
async function optionalValidateToken(req, res, next) {
  let token = null;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const candidate = req.headers.authorization.split(' ')[1];
    if (candidate && candidate !== 'undefined' && candidate !== 'null' && candidate.trim().length > 0) {
      token = candidate.trim();
    }
  }

  if (!token && req.cookies && req.cookies.bd_access_token) {
    const cookieCandidate = req.cookies.bd_access_token;
    if (cookieCandidate && cookieCandidate !== 'undefined' && cookieCandidate !== 'null') {
      token = cookieCandidate;
    }
  }

  if (!token) return next();

  try {
    const decoded = jwt.verify(token, getAccessTokenSecret());
    const user = await User.findById(decoded.userId).select('-password');
    if (user && user.isActive) {
      req.user = user;
      req.tokenPayload = decoded;
    }
  } catch (error) {
    // Invalid or expired token: continue as an anonymous visitor.
  }

  return next();
}

module.exports = {
  validateToken,
  optionalValidateToken,
  requireRoles,
};

