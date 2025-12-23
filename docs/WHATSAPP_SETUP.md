# WhatsApp Integration Setup Guide

This guide will help you set up WhatsApp Business API integration for the Hostel Management System.

## Overview

The WhatsApp integration allows students and managers to communicate via WhatsApp in addition to the in-app messaging system. It provides two methods:

1. **Direct API Integration** - Send messages directly via WhatsApp Business API (requires setup)
2. **WhatsApp Link Fallback** - Opens WhatsApp with pre-filled message (works immediately)

## Setup Options

### Option 1: WhatsApp Cloud API (Recommended - Free Tier Available)

1. **Create Meta Developer Account**
   - Go to https://developers.facebook.com/
   - Create a developer account
   - Create a new app

2. **Set Up WhatsApp Business**
   - Add "WhatsApp" product to your app
   - Follow the setup wizard
   - Get your Phone Number ID and Access Token

3. **Configure Environment Variables**
   Add to your `.env` file:
   ```env
   WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
   WHATSAPP_ACCESS_TOKEN=your_access_token
   WHATSAPP_VERIFY_TOKEN=your_custom_verify_token
   WHATSAPP_API_VERSION=v18.0
   ```

4. **Set Up Webhook** (Optional - for receiving messages)
   - In Meta Developer Console, configure webhook URL: `https://yourdomain.com/api/v1/whatsapp/webhook`
   - Use the verify token you set in `.env`
   - Subscribe to `messages` events

### Option 2: WhatsApp Link (No Setup Required)

If you don't configure the API credentials, the system will automatically fall back to generating WhatsApp links that open the WhatsApp app/web with a pre-filled message. This works immediately without any setup!

## Features

### Current Implementation

✅ **Send via WhatsApp Button** - Green WhatsApp icon in messaging interface
✅ **Automatic Fallback** - If API not configured, uses WhatsApp link
✅ **Phone Number Formatting** - Automatically formats Ghana phone numbers
✅ **Webhook Support** - Can receive incoming WhatsApp messages (when configured)
✅ **Message Tracking** - Messages sent via WhatsApp are saved in database

### How It Works

1. **User clicks WhatsApp button** in the messaging interface
2. **System tries to send via API** (if configured)
3. **If API fails or not configured**, generates WhatsApp link and opens it
4. **User completes message** in WhatsApp app/web
5. **Message is saved** to database for record keeping

## API Endpoints

### Send WhatsApp Message
```
POST /api/v1/whatsapp/send
Body: {
  receiver_id: "user_id",
  message: "Hello!"
}
```

### Get WhatsApp Link
```
GET /api/v1/whatsapp/link?receiver_id=user_id&message=Hello!
```

### Webhook Verification (GET)
```
GET /api/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=CHALLENGE
```

### Webhook Handler (POST)
```
POST /api/v1/whatsapp/webhook
```

## Phone Number Format

The system automatically formats phone numbers to E.164 format:
- `0241234567` → `233241234567`
- `+233241234567` → `233241234567`
- Numbers starting with `0` are converted to Ghana country code (233)

## Testing

### Test WhatsApp Link (No Setup Required)
1. Go to Messages page
2. Select a conversation
3. Type a message
4. Click the green WhatsApp icon
5. WhatsApp should open with pre-filled message

### Test API Integration (Requires Setup)
1. Configure environment variables
2. Send a test message via the WhatsApp button
3. Check if message is sent directly (no WhatsApp app opens)

## Troubleshooting

### WhatsApp button opens link instead of sending
- This means API credentials are not configured
- Either set up WhatsApp Cloud API or use the link method (which works fine!)

### "Failed to send WhatsApp message"
- Check if phone number is valid
- Verify API credentials are correct
- Check Meta Developer Console for API status

### Webhook not receiving messages
- Verify webhook URL is accessible from internet
- Check verify token matches
- Ensure webhook is subscribed to correct events

## Cost Considerations

- **WhatsApp Cloud API**: Free tier includes 1,000 conversations/month
- **WhatsApp Link**: Completely free (no API needed)
- **Template Messages**: Free for approved templates
- **Session Messages**: Free within 24-hour window

## Security Notes

- Never commit `.env` file with credentials
- Use environment variables for all sensitive data
- Verify webhook signatures in production
- Rate limit API calls to prevent abuse

## Next Steps

1. **For Quick Start**: Just use the WhatsApp link feature (no setup needed!)
2. **For Production**: Set up WhatsApp Cloud API for direct messaging
3. **For Advanced**: Configure webhooks to receive incoming messages

