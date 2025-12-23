import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// Load environment variables (in case they're not loaded yet)
dotenv.config();

// Create reusable transporter object using SMTP transport
const createTransporter = () => {
  // For development/testing, you can use Gmail or other SMTP services
  // For production, use a service like SendGrid, Mailgun, or AWS SES
  
  // Debug: Log environment variables (only in development)
  if (process.env.NODE_ENV === 'development') {
    console.log('\n📧 Email Service Config Check:');
    console.log('  EMAIL_SERVICE:', process.env.EMAIL_SERVICE || 'Not configured (using dev mode)');
    console.log('  EMAIL_USER:', process.env.EMAIL_USER ? `${process.env.EMAIL_USER.substring(0, 3)}***` : 'Not set');
    console.log('  EMAIL_APP_PASSWORD:', process.env.EMAIL_APP_PASSWORD ? 'Set (' + process.env.EMAIL_APP_PASSWORD.replace(/\s+/g, '').length + ' chars)' : 'Not set');
    console.log('  SMTP_HOST:', process.env.SMTP_HOST || 'Not set');
  }
  
  // Option 1: Gmail (for development/testing)
  if (process.env.EMAIL_SERVICE === 'gmail' && process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD) {
    console.log('✅ Using Gmail email service');
    
    // Remove all spaces from app password - Gmail requires 16 characters without spaces
    const appPassword = String(process.env.EMAIL_APP_PASSWORD).replace(/\s+/g, '').trim();
    const emailUser = String(process.env.EMAIL_USER).trim();
    
    // Verify app password length
    if (appPassword.length !== 16) {
      console.error('❌ ERROR: App password must be exactly 16 characters!');
      console.error('   Received length:', appPassword.length);
      console.error('   Make sure to remove all spaces from the app password');
      console.error('   Example: "abcd efgh ijkl mnop" should be "abcdefghijklmnop"');
      throw new Error(`Invalid app password length: ${appPassword.length} (expected 16). Make sure to remove all spaces.`);
    }
    
    // Use explicit SMTP configuration instead of service: 'gmail'
    // Sometimes this works better with app passwords
    return nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false, // true for 465, false for other ports (587)
      auth: {
        user: emailUser,
        pass: appPassword
      },
      tls: {
        rejectUnauthorized: false // Allow self-signed certificates
      },
      debug: process.env.NODE_ENV === 'development',
      logger: process.env.NODE_ENV === 'development'
    });
  }

  // Option 2: Generic SMTP (works with any SMTP server)
  if (process.env.SMTP_HOST) {
    console.log('✅ Using custom SMTP server:', process.env.SMTP_HOST);
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD || process.env.EMAIL_APP_PASSWORD
      },
      tls: {
        rejectUnauthorized: false
      }
    });
  }

  // Option 3: Development mode - log email instead of sending
  // This is useful when you don't have SMTP configured yet
  console.log('⚠️  WARNING: No email service configured. Using development mode (emails will be logged to console only).');
  console.log('   To enable email sending, configure EMAIL_SERVICE, EMAIL_USER, and EMAIL_APP_PASSWORD in .env file');
  console.log('   See EMAIL_SETUP_GUIDE.md for instructions\n');
  
  return {
    sendMail: async (options) => {
      console.log('\n📧 ===== EMAIL (Development Mode - Not Actually Sent) =====');
      console.log('To:', options.to);
      console.log('Subject:', options.subject);
      console.log('From:', options.from);
      // Extract links from HTML if present
      const linkMatches = options.html?.match(/https?:\/\/[^\s"<>]+/g);
      if (linkMatches) {
        console.log('\n🔗 Links found in email:');
        linkMatches.forEach((link, index) => {
          console.log(`   ${index + 1}. ${link}`);
        });
      }
      console.log('\n📄 Email HTML Preview (first 500 chars):');
      console.log(options.html?.substring(0, 500) || 'No HTML content');
      console.log('\n========================================================\n');
      return { messageId: 'dev-' + Date.now(), accepted: [options.to] };
    },
    verify: async () => {
      return true; // Always return true in dev mode
    }
  };
};

const transporter = createTransporter();

/**
 * Verify email transporter connection
 */
export const verifyEmailConnection = async () => {
  try {
    if (transporter.verify) {
      await transporter.verify();
      console.log('✅ Email server connection verified');
      return true;
    }
    return true; // Dev mode always returns true
  } catch (error) {
    console.error('❌ Email server connection failed:', error.message);
    return false;
  }
};

/**
 * Send password reset email
 * @param {string} email - Recipient email address
 * @param {string} resetToken - Password reset token
 * @param {string} userName - User's name (optional)
 */
export const sendPasswordResetEmail = async (email, resetToken, userName = 'User') => {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password/${resetToken}`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || `"HostelHub" <${process.env.EMAIL_USER || 'noreply@hostelhub.com'}>`,
    to: email,
    subject: 'Password Reset Request - HostelHub',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">HostelHub</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0;">
          <h2 style="color: #667eea; margin-top: 0;">Password Reset Request</h2>
          <p>Hello ${userName},</p>
          <p>We received a request to reset your password for your HostelHub account.</p>
          <p>Click the button below to reset your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">Reset Password</a>
          </div>
          <p>Or copy and paste this link into your browser:</p>
          <p style="background: #fff; padding: 10px; border-radius: 5px; word-break: break-all; font-size: 12px; color: #666;">${resetUrl}</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            This link will expire in 1 hour. If you didn't request a password reset, please ignore this email.
          </p>
          <p style="color: #999; font-size: 12px;">
            Best regards,<br>The HostelHub Team
          </p>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Password reset email sent successfully!');
    console.log('   Message ID:', info.messageId);
    console.log('   To:', mailOptions.to);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Failed to send password reset email:', error);
    throw new Error('Failed to send password reset email: ' + error.message);
  }
};

/**
 * Send email verification email
 * @param {string} email - Recipient email address
 * @param {string} verificationToken - Email verification token
 * @param {string} userName - User's name (optional)
 */
export const sendEmailVerification = async (email, verificationToken, userName = 'User') => {
  const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email/${verificationToken}`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || `"HostelHub" <${process.env.EMAIL_USER || 'noreply@hostelhub.com'}>`,
    to: email,
    subject: 'Verify Your Email - HostelHub',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">HostelHub</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0;">
          <h2 style="color: #667eea; margin-top: 0;">Verify Your Email Address</h2>
          <p>Hello ${userName},</p>
          <p>Thank you for registering with HostelHub! Please verify your email address to complete your registration and access your dashboard.</p>
          <p>Click the button below to verify your email:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">Verify Email</a>
          </div>
          <p>Or copy and paste this link into your browser:</p>
          <p style="background: #fff; padding: 10px; border-radius: 5px; word-break: break-all; font-size: 12px; color: #666;">${verificationUrl}</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            This link will expire in 24 hours. If you didn't create an account, please ignore this email.
          </p>
          <p style="color: #999; font-size: 12px;">
            Best regards,<br>The HostelHub Team
          </p>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email verification sent successfully!');
    console.log('   Message ID:', info.messageId);
    console.log('   To:', mailOptions.to);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Failed to send email verification:', error);
    
    // Provide more helpful error messages
    if (error.code === 'EAUTH' || error.message?.includes('Invalid login') || error.message?.includes('BadCredentials')) {
      console.error('\n❌ Gmail Authentication Failed!');
      console.error('Please verify:');
      console.error('   1. App password is correct (16 characters, NO spaces)');
      console.error('   2. 2-Step Verification is enabled: https://myaccount.google.com/security');
      console.error('   3. App password was generated from: https://myaccount.google.com/apppasswords');
      console.error('   4. EMAIL_USER in .env matches your Google account email');
      console.error('\nCurrent config:');
      console.error('   EMAIL_USER:', process.env.EMAIL_USER);
      console.error('   EMAIL_APP_PASSWORD length:', process.env.EMAIL_APP_PASSWORD?.replace(/\s+/g, '').length, 'chars');
      throw new Error('Gmail authentication failed. Please check your app password and 2-Step Verification settings. See EMAIL_SETUP_GUIDE.md for help.');
    }
    
    throw new Error('Failed to send email verification: ' + error.message);
  }
};

/**
 * Send email verification code (OTP) before account creation
 * @param {string} email - Recipient email address
 * @param {string} verificationCode - 6-digit verification code
 */
export const sendEmailVerificationCode = async (email, verificationCode) => {
  const mailOptions = {
    from: process.env.EMAIL_FROM || `"HostelHub" <${process.env.EMAIL_USER || 'noreply@hostelhub.com'}>`,
    to: email,
    subject: 'Verify Your Email - HostelHub',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">HostelHub</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0;">
          <h2 style="color: #667eea; margin-top: 0;">Verify Your Email Address</h2>
          <p>Hello,</p>
          <p>Thank you for signing up with HostelHub! Please use the verification code below to verify your email address and complete your account creation.</p>
          <div style="text-align: center; margin: 30px 0;">
            <div style="background: #fff; border: 2px solid #667eea; border-radius: 10px; padding: 20px; display: inline-block;">
              <p style="font-size: 14px; color: #666; margin: 0 0 10px 0;">Your verification code is:</p>
              <p style="font-size: 36px; font-weight: bold; color: #667eea; letter-spacing: 8px; margin: 0;">${verificationCode}</p>
            </div>
          </div>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            This code will expire in 10 minutes. If you didn't request this code, please ignore this email.
          </p>
          <p style="color: #999; font-size: 12px;">
            Best regards,<br>The HostelHub Team
          </p>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email verification code sent successfully!');
    console.log('   Message ID:', info.messageId);
    console.log('   To:', mailOptions.to);
    console.log('   Code:', verificationCode);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Failed to send email verification code:', error);
    
    // Provide more helpful error messages
    if (error.code === 'EAUTH' || error.message?.includes('Invalid login') || error.message?.includes('BadCredentials')) {
      console.error('\n❌ Gmail Authentication Failed!');
      console.error('Please verify:');
      console.error('   1. App password is correct (16 characters, NO spaces)');
      console.error('   2. 2-Step Verification is enabled: https://myaccount.google.com/security');
      console.error('   3. App password was generated from: https://myaccount.google.com/apppasswords');
      console.error('   4. EMAIL_USER in .env matches your Google account email');
      console.error('\nCurrent config:');
      console.error('   EMAIL_USER:', process.env.EMAIL_USER);
      console.error('   EMAIL_APP_PASSWORD length:', process.env.EMAIL_APP_PASSWORD?.replace(/\s+/g, '').length, 'chars');
      throw new Error('Gmail authentication failed. Please check your app password and 2-Step Verification settings. See EMAIL_SETUP_GUIDE.md for help.');
    }
    
    throw new Error('Failed to send email verification code: ' + error.message);
  }
};

/**
 * Test email configuration
 */
export const testEmailConfig = async () => {
  try {
    const testEmail = process.env.EMAIL_USER || 'test@example.com';
    console.log('\n🧪 Testing email configuration...');
    
    const testResult = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"HostelHub Test" <${process.env.EMAIL_USER || 'noreply@hostelhub.com'}>`,
      to: testEmail,
      subject: 'Test Email from HostelHub',
      html: '<p>This is a test email to verify your email configuration.</p>'
    });
    
    console.log('✅ Test email sent successfully!');
    console.log('   Message ID:', testResult.messageId);
    return { success: true, messageId: testResult.messageId };
  } catch (error) {
    console.error('❌ Test email failed:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Send booking receipt notification email
 * @param {string} email - Student's email address
 * @param {string} studentName - Student's name
 * @param {string} bookingReference - Booking reference code
 * @param {string} receiptUrl - URL to download receipt
 */
export const sendBookingReceiptEmail = async (email, studentName, bookingReference, receiptUrl) => {
  const backendUrl = process.env.BACKEND_URL || process.env.API_URL || 'http://localhost:5000';
  const downloadUrl = receiptUrl.startsWith('http') 
    ? receiptUrl 
    : `${backendUrl}/api/v1${receiptUrl}`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || `"HostelHub" <${process.env.EMAIL_USER || 'noreply@hostelhub.com'}>`,
    to: email,
    subject: 'Your Booking Receipt is Ready - HostelHub',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Booking Receipt Ready</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">HostelHub</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0;">
          <h2 style="color: #667eea; margin-top: 0;">🎉 Your Booking Has Been Approved!</h2>
          <p>Hello ${studentName},</p>
          <p>Great news! Your booking (Reference: <strong>${bookingReference}</strong>) has been approved by the manager.</p>
          <p>Your official booking receipt is now available for download. Please keep this receipt safe as you'll need it during check-in.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${downloadUrl}" style="background: #667eea; color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px;">📥 Download Receipt PDF</a>
          </div>
          <p style="background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <strong>Important:</strong> Please present this receipt during check-in for verification. You can also download it anytime from your dashboard.
          </p>
          <p>If you have any questions or concerns, please don't hesitate to contact us.</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            Best regards,<br>The HostelHub Team
          </p>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Booking receipt email sent successfully!');
    console.log('   Message ID:', info.messageId);
    console.log('   To:', mailOptions.to);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Failed to send booking receipt email:', error);
    throw new Error('Failed to send booking receipt email: ' + error.message);
  }
};

export default transporter;
