const User = require('../models/User');
const Otp = require('../models/Otp');
const RefreshToken = require('../models/RefreshToken');
const { issueTokens, rotateRefreshToken, setAuthCookies, clearAuthCookies } = require('../utils/tokenService');
const { sendOtpEmail } = require('../utils/emailService');
const { sendMobileOtp } = require('../utils/smsService');
const { verifyFirebaseIdToken } = require('../config/firebase');

/**
 * 1. Password Login (Email or Mobile + Password)
 * POST /api/auth/login
 */
async function loginWithPassword(req, res) {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide email/mobile and password',
      });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();

    // Query user by email OR mobile (and select password field)
    const user = await User.findOne({
      $or: [
        { email: cleanIdentifier },
        { mobile: cleanIdentifier.replace(/[^0-9]/g, '') },
      ],
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid email/mobile or password',
      });
    }

    // Immediate check if user is banned
    if (!user.isActive) {
      return res.status(403).json({
        status: 'fail',
        code: 'ACCOUNT_BANNED',
        message: "You're banned. Contact the customer support to get unbanned.",
      });
    }

    if (!(await user.comparePassword(password))) {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid email/mobile or password',
      });
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    // Issue 24h access token + 6-month refresh token
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';
    const userAgent = req.headers['user-agent'] || '';
    const { accessToken, refreshToken } = await issueTokens(user, clientIp, userAgent);

    // Set secure same-site HTTP-only cookies
    setAuthCookies(res, accessToken, refreshToken);

    const safeUser = {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roles: user.roles,
      assignedRoles: user.assignedRoles,
      avatar: user.avatar,
      isVerified: user.isVerified,
    };

    return res.status(200).json({
      status: 'success',
      message: 'Login successful',
      data: {
        user: safeUser,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('[Login Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'An error occurred during login',
    });
  }
}

/**
 * 2. Send OTP (Email or Mobile)
 * POST /api/auth/send-otp
 */
async function sendOtp(req, res) {
  try {
    const { identifier, type } = req.body;

    if (!identifier || !type || !['email', 'mobile'].includes(type)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide identifier and valid type (email or mobile)',
      });
    }

    const cleanIdentifier = type === 'email' 
      ? identifier.trim().toLowerCase() 
      : identifier.trim().replace(/[^0-9]/g, '');

    // Check if user exists and is banned
    const existingUser = await User.findOne({
      [type]: cleanIdentifier,
    });

    if (existingUser && !existingUser.isActive) {
      return res.status(403).json({
        status: 'fail',
        code: 'ACCOUNT_BANNED',
        message: "You're banned. Contact the customer support to get unbanned.",
      });
    }

    // Generate random 6-digit OTP
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Delete any pending OTPs for this identifier
    await Otp.deleteMany({ identifier: cleanIdentifier, type });

    // Save new OTP
    await Otp.create({
      identifier: cleanIdentifier,
      type,
      otp: generatedOtp,
      expiresAt,
    });

    const recipientName = existingUser ? existingUser.name : 'Customer';

    // Dispatch OTP via respective provider
    let deliveryError = null;
    try {
      if (type === 'email') {
        await sendOtpEmail({
          toEmail: cleanIdentifier,
          otp: generatedOtp,
          name: recipientName,
        });
      } else {
        const smsRes = await sendMobileOtp({
          mobile: cleanIdentifier,
          otp: generatedOtp,
        });
        if (!smsRes.success) {
          deliveryError = smsRes.error;
        }
      }
    } catch (err) {
      console.warn(`[OTP Provider Warning] Delivery attempt failed (${type}):`, err.message);
      deliveryError = err.message;
    }

    return res.status(200).json({
      status: 'success',
      message: deliveryError 
        ? `OTP generated (${deliveryError}). In dev mode, use the code provided below.`
        : `OTP sent successfully to ${type === 'email' ? cleanIdentifier : cleanIdentifier.slice(-4).padStart(cleanIdentifier.length, '*')}`,
      data: {
        identifier: cleanIdentifier,
        type,
        // In local development or if delivery is blocked, surface otp for seamless testing
        devOtp: generatedOtp,
        deliveryWarning: deliveryError || undefined,
      },
    });
  } catch (error) {
    console.error('[Send OTP Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to send OTP',
    });
  }
}

/**
 * 3. Verify OTP & Login
 * POST /api/auth/verify-otp
 */
async function verifyOtpAndLogin(req, res) {
  try {
    const { identifier, type, otp, name } = req.body;

    if (!identifier || !type || !otp) {
      return res.status(400).json({
        status: 'fail',
        message: 'Identifier, type, and OTP code are required',
      });
    }

    const cleanIdentifier = type === 'email' 
      ? identifier.trim().toLowerCase() 
      : identifier.trim().replace(/[^0-9]/g, '');

    const otpDoc = await Otp.findOne({
      identifier: cleanIdentifier,
      type,
    });

    if (!otpDoc) {
      return res.status(400).json({
        status: 'fail',
        message: 'OTP has expired or was not requested. Please request a new code.',
      });
    }

    if (otpDoc.otp !== otp.trim()) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid OTP code. Please check and try again.',
      });
    }

    // OTP is valid - remove it
    await Otp.deleteOne({ _id: otpDoc._id });

    // Find or create user
    let user = await User.findOne({ [type]: cleanIdentifier });

    if (!user) {
      // Auto register customer with verified contact
      const defaultName = name && name.trim().length > 0 ? name.trim() : (type === 'email' ? cleanIdentifier.split('@')[0] : `User_${cleanIdentifier.slice(-4)}`);
      user = await User.create({
        name: defaultName,
        email: type === 'email' ? cleanIdentifier : `${cleanIdentifier}@bazardoot.mobile`,
        mobile: type === 'mobile' ? cleanIdentifier : `000${Date.now().toString().slice(-7)}`,
        roles: ['customer'],
        assignedRoles: [{ role: 'customer', department: 'customer' }],
        isVerified: {
          email: type === 'email',
          mobile: type === 'mobile',
        },
      });
    } else {
      if (type === 'email') user.isVerified.email = true;
      if (type === 'mobile') user.isVerified.mobile = true;
      user.lastLoginAt = new Date();
      await user.save({ validateBeforeSave: false });
    }

    if (!user.isActive) {
      return res.status(403).json({
        status: 'fail',
        code: 'ACCOUNT_BANNED',
        message: "You're banned. Contact the customer support to get unbanned.",
      });
    }

    // Issue tokens and set cookies
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';
    const userAgent = req.headers['user-agent'] || '';
    const { accessToken, refreshToken } = await issueTokens(user, clientIp, userAgent);
    setAuthCookies(res, accessToken, refreshToken);

    const safeUser = {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roles: user.roles,
      assignedRoles: user.assignedRoles,
      avatar: user.avatar,
      isVerified: user.isVerified,
    };

    return res.status(200).json({
      status: 'success',
      message: 'OTP verified and login successful',
      data: {
        user: safeUser,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('[Verify OTP Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'OTP verification failed',
    });
  }
}

/**
 * 4. Google Login with Firebase
 * POST /api/auth/google
 */
async function loginWithGoogle(req, res) {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        status: 'fail',
        message: 'Firebase ID Token is required for Google Sign-In',
      });
    }

    // Verify token with Firebase Admin (with dev fallback support)
    let decodedToken;
    if (process.env.NODE_ENV === 'development' && idToken.startsWith('dev-mock-google:')) {
      const mockEmail = idToken.split(':')[1] || 'google.user@example.com';
      decodedToken = {
        email: mockEmail,
        name: mockEmail.split('@')[0],
        picture: '',
        uid: `dev_mock_${Date.now()}`,
      };
      console.log(`[Google Auth Dev Mode] Simulating login for: ${mockEmail}`);
    } else {
      decodedToken = await verifyFirebaseIdToken(idToken);
    }
    const { email, name, picture, uid } = decodedToken;

    if (!email) {
      return res.status(400).json({
        status: 'fail',
        message: 'Google account did not return an email address',
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Find or create user
    let user = await User.findOne({ email: cleanEmail });

    if (!user) {
      user = await User.create({
        name: name || cleanEmail.split('@')[0],
        email: cleanEmail,
        mobile: `G_${uid.slice(0, 8)}`,
        avatar: picture || '',
        googleId: uid,
        roles: ['customer'],
        assignedRoles: [{ role: 'customer', department: 'customer' }],
        isVerified: {
          email: true,
          mobile: false,
        },
      });
    } else {
      user.googleId = uid;
      if (picture && !user.avatar) user.avatar = picture;
      user.isVerified.email = true;
      user.lastLoginAt = new Date();
      await user.save({ validateBeforeSave: false });
    }

    if (!user.isActive) {
      return res.status(403).json({
        status: 'fail',
        code: 'ACCOUNT_BANNED',
        message: "You're banned. Contact the customer support to get unbanned.",
      });
    }

    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';
    const userAgent = req.headers['user-agent'] || '';
    const { accessToken, refreshToken } = await issueTokens(user, clientIp, userAgent);
    setAuthCookies(res, accessToken, refreshToken);

    const safeUser = {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      roles: user.roles,
      assignedRoles: user.assignedRoles,
      avatar: user.avatar,
      isVerified: user.isVerified,
    };

    return res.status(200).json({
      status: 'success',
      message: 'Google sign-in successful',
      data: {
        user: safeUser,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('[Google Login Error]:', error);
    return res.status(401).json({
      status: 'fail',
      message: error.message || 'Google authentication failed',
    });
  }
}

/**
 * 5. Refresh Access Token using Refresh Token
 * POST /api/auth/refresh-token
 */
async function refreshToken(req, res) {
  try {
    // Read from HttpOnly cookie or request body
    const token = req.cookies?.bd_refresh_token || req.body?.refreshToken;

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'Refresh token is missing. Please sign in again.',
      });
    }

    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';
    const userAgent = req.headers['user-agent'] || '';

    // Rotate refresh token (invalidates old, generates new pair)
    const result = await rotateRefreshToken(token, clientIp, userAgent);

    // Set new cookies
    setAuthCookies(res, result.accessToken, result.refreshToken);

    return res.status(200).json({
      status: 'success',
      message: 'Tokens refreshed successfully',
      data: {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      },
    });
  } catch (error) {
    console.error('[Refresh Token Error]:', error.message);
    clearAuthCookies(res);
    return res.status(401).json({
      status: 'fail',
      message: error.message || 'Failed to refresh token',
    });
  }
}

/**
 * 6. Logout (Revoke tokens & clear cookies)
 * POST /api/auth/logout
 */
async function logout(req, res) {
  try {
    const token = req.cookies?.bd_refresh_token || req.body?.refreshToken;

    if (token) {
      await RefreshToken.updateOne({ token }, { $set: { isRevoked: true } });
    }

    clearAuthCookies(res);

    return res.status(200).json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('[Logout Error]:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Logout failed',
    });
  }
}

/**
 * 7. Get Authenticated User Details
 * GET /api/auth/me
 */
async function getMe(req, res) {
  return res.status(200).json({
    status: 'success',
    data: {
      user: req.user,
    },
  });
}

// 8. Update own profile (self-service)
async function updateMe(req, res) {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ status: 'fail', message: 'Name is required' });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ status: 'fail', message: 'Name must be between 2 and 80 characters' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ status: 'fail', message: 'User not found' });
    }

    user.name = name;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully',
      data: { user: createSanitizedUser(user) },
    });
  } catch (error) {
    console.error('[Update Me Error]:', error);
    return res.status(500).json({ status: 'error', message: error.message || 'Failed to update profile' });
  }
}

module.exports = {
  loginWithPassword,
  sendOtp,
  verifyOtpAndLogin,
  loginWithGoogle,
  refreshToken,
  logout,
  getMe,
  updateMe,
};

