const fs = require('fs');
const path = require('path');

let cachedLogoBase64 = null;
function getLogoDataUri() {
  if (!cachedLogoBase64) {
    try {
      const logoPath = path.resolve(__dirname, '../../../bazardootlogo.svg');
      if (fs.existsSync(logoPath)) {
        const svgContent = fs.readFileSync(logoPath, 'utf8');
        cachedLogoBase64 = `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`;
      }
    } catch (e) {
      console.warn('Could not read bazardootlogo.svg for email:', e.message);
    }
  }
  return cachedLogoBase64 || '';
}

/**
 * Email template for sending OTP verification codes.
 */
function getOtpEmailTemplate({ otp, name = 'Valued Customer', validityMinutes = 10 }) {
  const logoDataUri = getLogoDataUri();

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
      background: #0f172a;
      padding: 28px 24px;
      text-align: center;
      border-bottom: 1px solid #1e293b;
    }
    .logo-img {
      max-width: 220px;
      height: auto;
      margin: 0 auto 8px auto;
      display: block;
    }
    .header p {
      margin: 6px 0 0;
      font-size: 13px;
      color: #94a3b8;
      letter-spacing: 0.5px;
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
      ${logoDataUri ? `<img src="${logoDataUri}" alt="Bazardoot" class="logo-img" />` : '<h1 style="color:#ffffff;margin:0;">Bazardoot</h1>'}
      <p>Secure Account Access & Verification</p>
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
