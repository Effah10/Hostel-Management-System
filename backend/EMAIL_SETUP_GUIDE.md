# 📧 Email Service Setup Guide

## Quick Setup Options

### Option 1: Gmail (Recommended for Development)

1. **Enable 2-Step Verification**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable **2-Step Verification** if not already enabled

2. **Generate App Password**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select **Mail** as the app
   - Select **Other (Custom name)** as the device
   - Enter "HostelHub" as the name
   - Click **Generate**
   - Copy the 16-character password (it will look like: `abcd efgh ijkl mnop`)

3. **Update .env File**
   
   Add these variables to your `backend/.env` file:
   
   ```env
   EMAIL_SERVICE=gmail
   EMAIL_USER=your-email@gmail.com
   EMAIL_APP_PASSWORD=abcdefghijklmnop
   EMAIL_FROM="HostelHub <your-email@gmail.com>"
   FRONTEND_URL=http://localhost:3000
   ```
   
   **Important Notes:**
   - Remove ALL spaces from the app password (it should be exactly 16 characters)
   - Use the email address associated with your Google account
   - The app password is different from your regular Gmail password

4. **Test Email Configuration**
   
   Run the test script:
   ```bash
   node scripts/test-email.js
   ```

5. **Restart Backend Server**
   
   After updating `.env`, restart your backend server:
   ```bash
   npm start
   ```

### Option 2: Custom SMTP Server

If you have your own SMTP server (e.g., from your hosting provider):

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
EMAIL_USER=your-email@example.com
EMAIL_PASSWORD=your-password
EMAIL_FROM="HostelHub <your-email@example.com>"
FRONTEND_URL=http://localhost:3000
```

### Option 3: Development Mode (No Email Sending)

If you don't configure email settings, the system will run in development mode:
- Emails will be logged to the console
- Verification links will be displayed in the console
- No actual emails will be sent

This is useful for local development when you don't have email configured yet.

## Troubleshooting

### Error: "Invalid login: 535-5.7.8 Username and Password not accepted"

**Causes:**
1. ❌ App password is incorrect
2. ❌ 2-Step Verification is not enabled
3. ❌ Email address doesn't match your Google account
4. ❌ App password has spaces (remove them)
5. ❌ Using regular Gmail password instead of app password

**Solution:**
1. Verify 2-Step Verification is enabled: https://myaccount.google.com/security
2. Generate a new app password: https://myaccount.google.com/apppasswords
3. Make sure there are NO spaces in the app password
4. Verify EMAIL_USER matches your Google account email exactly
5. Restart the backend server after updating .env

### Error: "Connection timeout" or "ECONNREFUSED"

**Causes:**
- Firewall blocking SMTP port
- Incorrect SMTP host/port
- Network connectivity issues

**Solution:**
- Check if port 587 (or 465) is open
- Verify SMTP_HOST and SMTP_PORT are correct
- Try using port 587 with `secure: false` instead of 465

### Test Your Configuration

Run the test script to verify your email setup:

```bash
cd backend
node scripts/test-email.js
```

This will:
1. Verify email server connection
2. Send a test email
3. Test verification email sending

## Production Recommendations

For production, consider using:
- **SendGrid** - Reliable email delivery service
- **Mailgun** - Transactional email API
- **AWS SES** - Amazon Simple Email Service
- **Postmark** - Fast transactional email

These services provide better deliverability, analytics, and reliability than Gmail SMTP.

## Environment Variables Reference

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `EMAIL_SERVICE` | Email service type | No | `gmail` |
| `EMAIL_USER` | Email address for sending | Yes (if using email) | `user@gmail.com` |
| `EMAIL_APP_PASSWORD` | App password (Gmail) | Yes (if using Gmail) | `abcdefghijklmnop` |
| `EMAIL_PASSWORD` | SMTP password | Yes (if using custom SMTP) | `your-password` |
| `EMAIL_FROM` | From address | No | `"HostelHub <noreply@hostelhub.com>"` |
| `SMTP_HOST` | SMTP server host | Yes (if using custom SMTP) | `smtp.example.com` |
| `SMTP_PORT` | SMTP server port | No | `587` |
| `SMTP_SECURE` | Use TLS/SSL | No | `false` |
| `FRONTEND_URL` | Frontend URL for links | Yes | `http://localhost:3000` |

## Need Help?

If you're still having issues:
1. Check the server console logs for detailed error messages
2. Run `node scripts/test-email.js` to test your configuration
3. Verify all environment variables are set correctly
4. Make sure you've restarted the server after changing .env
