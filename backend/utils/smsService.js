const axios = require('axios');

/**
 * Format mobile number with country code (defaults to 91 for India if not present)
 */
function formatMobileNumber(mobile) {
  const cleaned = mobile.toString().replace(/[^0-9]/g, '');
  if (cleaned.length === 10) {
    return `91${cleaned}`;
  }
  return cleaned;
}

/**
 * Reusable function to send OTP using MSG91
 */
async function sendMobileOtp({ mobile, otp }) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  const senderId = process.env.MSG91_SENDER_ID || 'BZDOOT';
  const formattedMobile = formatMobileNumber(mobile);

  try {
    // MSG91 v5 OTP API
    const response = await axios({
      method: 'post',
      url: 'https://control.msg91.com/api/v5/otp',
      params: {
        template_id: templateId,
        mobile: formattedMobile,
        authkey: authKey,
        otp: otp,
      },
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      data: {
        sender: senderId,
        otp: otp,
      },
    });

    console.log(`[MSG91 SMS] Sent OTP to ${formattedMobile}:`, response.data);
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error(
      `[MSG91 SMS Error] Failed to send OTP to ${formattedMobile}:`,
      error.response?.data || error.message
    );
    // Return gracefully or throw so the caller can report
    return {
      success: false,
      error: error.response?.data || error.message,
    };
  }
}

module.exports = {
  sendMobileOtp,
  formatMobileNumber,
};
