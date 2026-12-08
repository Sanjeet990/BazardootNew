const express = require('express');
const router = express.Router();
const {
  loginWithPassword,
  sendOtp,
  verifyOtpAndLogin,
  loginWithGoogle,
  refreshToken,
  logout,
  getMe,
  updateMe,
} = require('../controller/authController');
const { protect, validateToken } = require('../middleware/authMiddleware');

// Public Auth Endpoints
router.post('/login', loginWithPassword);
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtpAndLogin);
router.post('/google', loginWithGoogle);
router.post('/refresh-token', refreshToken);
router.post('/logout', logout);

// Protected Auth Endpoints
router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.get('/validate-token', validateToken, (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Token is valid',
    data: { user: req.user },
  });
});

module.exports = router;
