const nodemailer = require('nodemailer');
const { getOtpEmailTemplate } = require('../templates/email/otpEmailTemplate');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USERNAME,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }
  return transporter;
}

/**
 * Reusable function to send an OTP email using stored templates.
 */
async function sendOtpEmail({ toEmail, otp, name = 'Customer' }) {
  try {
    const htmlContent = getOtpEmailTemplate({ otp, name, validityMinutes: 10 });
    const mailOptions = {
      from: `"Bazardoot Support" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USERNAME}>`,
      to: toEmail,
      subject: `Your Bazardoot Login Code: ${otp}`,
      html: htmlContent,
    };

    const mailer = getTransporter();
    const info = await mailer.sendMail(mailOptions);
    console.log(`[Email Service] OTP successfully sent to ${toEmail}. Message ID: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[Email Service Error] Failed sending OTP email to ${toEmail}:`, error.message);
    throw new Error(`Email delivery failed: ${error.message}`);
  }
}

/**
 * Reusable generic email sender
 */
async function sendGenericEmail({ to, subject, html, text }) {
  try {
    const mailer = getTransporter();
    const info = await mailer.sendMail({
      from: `"Bazardoot" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USERNAME}>`,
      to,
      subject,
      html,
      text,
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[Email Service Error]', error);
    throw error;
  }
}

module.exports = {
  sendOtpEmail,
  sendGenericEmail,
};
