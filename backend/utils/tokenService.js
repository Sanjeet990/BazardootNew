const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');

const ACCESS_TOKEN_SECRET = process.env.JWT_ACCESS_SECRET || 'bd_default_access_secret_2026';
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET || 'bd_default_refresh_secret_2026';

// 24 hours in ms and string
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '24h';
const ACCESS_MAX_AGE_MS = 24 * 60 * 60 * 1000;

// 6 months (180 days) in ms and string
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '180d';
const REFRESH_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

/**
 * Generate Access Token (24 hours)
 */
function generateAccessToken(user) {
  const payload = {
    userId: user._id.toString(),
    email: user.email,
    mobile: user.mobile,
    roles: user.roles || [],
  };

  return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_EXPIRES_IN,
  });
}

/**
 * Generate and store Refresh Token (6 months)
 */
async function generateAndSaveRefreshToken(user, ipAddress = '', userAgent = '') {
  const tokenString = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);

  const refreshToken = await RefreshToken.create({
    user: user._id,
    token: tokenString,
    expiresAt: expiresAt,
    createdByIp: ipAddress,
    userAgent: userAgent,
  });

  return refreshToken.token;
}

/**
 * Issue both tokens together
 */
async function issueTokens(user, ipAddress = '', userAgent = '') {
  const accessToken = generateAccessToken(user);
  const refreshToken = await generateAndSaveRefreshToken(user, ipAddress, userAgent);

  return { accessToken, refreshToken };
}

/**
 * Verify Access Token
 */
function verifyAccessToken(token) {
  try {
    return jwt.verify(token, ACCESS_TOKEN_SECRET);
  } catch (error) {
    return null;
  }
}

/**
 * Refresh Token Rotation (Revokes old refresh token and generates new pair)
 */
async function rotateRefreshToken(tokenString, ipAddress = '', userAgent = '') {
  const existingToken = await RefreshToken.findOne({ token: tokenString }).populate('user');

  if (!existingToken) {
    throw new Error('Refresh token not found');
  }

  // Token reuse detection: if revoked token is used, compromise could have happened
  if (existingToken.isRevoked) {
    // Revoke all tokens for this user for security
    await RefreshToken.updateMany(
      { user: existingToken.user._id },
      { $set: { isRevoked: true } }
    );
    throw new Error('Revoked refresh token presented. All sessions terminated for security.');
  }

  if (Date.now() >= existingToken.expiresAt.getTime()) {
    throw new Error('Refresh token has expired. Please sign in again.');
  }

  const user = existingToken.user;
  if (!user || !user.isActive) {
    throw new Error('User account is inactive or not found.');
  }

  // Generate new tokens
  const newAccessToken = generateAccessToken(user);
  const newRefreshTokenString = crypto.randomBytes(40).toString('hex');
  const newExpiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);

  // Mark old token as revoked and link replacement
  existingToken.isRevoked = true;
  existingToken.replacedByToken = newRefreshTokenString;
  await existingToken.save();

  // Create new active refresh token
  await RefreshToken.create({
    user: user._id,
    token: newRefreshTokenString,
    expiresAt: newExpiresAt,
    createdByIp: ipAddress,
    userAgent: userAgent,
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshTokenString,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roles: user.roles,
      assignedRoles: user.assignedRoles,
      avatar: user.avatar,
    },
  };
}

/**
 * Set HTTP-Only SameSite Cookies
 */
function setAuthCookies(res, accessToken, refreshToken) {
  const isProduction = process.env.NODE_ENV === 'production';

  // Access Token Cookie (24 hours)
  res.cookie('bd_access_token', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: ACCESS_MAX_AGE_MS,
    path: '/',
  });

  // Refresh Token Cookie (6 months)
  res.cookie('bd_refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: REFRESH_MAX_AGE_MS,
    path: '/',
  });
}

/**
 * Clear Auth Cookies on Logout
 */
function clearAuthCookies(res) {
  const isProduction = process.env.NODE_ENV === 'production';

  res.clearCookie('bd_access_token', {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  });

  res.clearCookie('bd_refresh_token', {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  });
}

module.exports = {
  generateAccessToken,
  issueTokens,
  verifyAccessToken,
  rotateRefreshToken,
  setAuthCookies,
  clearAuthCookies,
};
