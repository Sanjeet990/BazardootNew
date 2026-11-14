/**
 * Email template for sending OTP verification codes.
 */
function getOtpEmailTemplate({ otp, name = 'Valued Customer', validityMinutes = 10 }) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Your Bazardoot Verification Code</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #f8fafc;
      margin: 0;
      padding: 24px;
      color: #0f172a;
    }
    .container {
      max-width: 520px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
      border: 1px solid #e2e8f0;
    }
    .header {
      background: linear-gradient(135deg, #0284c7, #4f46e5);
      padding: 32px 24px;
      text-align: center;
      color: #ffffff;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    .header p {
      margin: 4px 0 0;
      font-size: 13px;
      opacity: 0.9;
    }
    .content {
      padding: 32px 24px;
    }
    .otp-box {
      background-color: #f0f9ff;
      border: 2px dashed #0284c7;
      border-radius: 12px;
      padding: 18px;
      text-align: center;
      margin: 24px 0;
    }
    .otp-code {
      font-size: 36px;
      font-weight: 800;
      letter-spacing: 8px;
      color: #0284c7;
      margin: 0;
    }
    .footer {
      border-top: 1px solid #f1f5f9;
      padding: 20px 24px;
      text-align: center;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Bazardoot</h1>
      <p>Secure Account Access</p>
    </div>
    <div class="content">
      <p style="font-size: 15px; margin-top: 0;">Hello <strong>${name}</strong>,</p>
      <p style="font-size: 14px; color: #475569; line-height: 1.6;">
        You requested a One-Time Password (OTP) to sign in to your Bazardoot account. Please use the verification code below:
      </p>
      
      <div class="otp-box">
        <div class="otp-code">${otp}</div>
      </div>

      <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
        This code is valid for <strong>${validityMinutes} minutes</strong>. For your security, never share this OTP with anyone.
      </p>
      <p style="font-size: 13px; color: #94a3b8; margin-bottom: 0;">
        If you did not request this login attempt, please ignore this email or contact support.
      </p>
    </div>
    <div class="footer">
      &copy; 2026 Bazardoot Ecommerce. All rights reserved.
    </div>
  </div>
</body>
</html>
  `.trim();
}

module.exports = {
  getOtpEmailTemplate,
};
