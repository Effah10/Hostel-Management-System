import asyncHandler from 'express-async-handler';
import { sendWhatsAppMessage, sendWhatsAppTemplate, generateWhatsAppLink, formatPhoneNumber } from '../utils/whatsapp.js';
import User from '../models/User.js';
import Message from '../models/Message.js';

// @desc    Send WhatsApp message
// @route   POST /api/whatsapp/send
// @access  Private
export const sendWhatsApp = asyncHandler(async (req, res) => {
  const { receiver_id, message, phone_number } = req.body;

  if (!message || !message.trim()) {
    res.status(400);
    throw new Error('Message is required');
  }

  let recipientPhone = phone_number;

  // If receiver_id is provided, get phone from user
  if (receiver_id && !phone_number) {
    const receiver = await User.findById(receiver_id);
    if (!receiver) {
      res.status(404);
      throw new Error('Receiver not found');
    }

    recipientPhone = receiver.contact?.phone;
    if (!recipientPhone) {
      res.status(400);
      throw new Error('Receiver does not have a phone number');
    }
  }

  if (!recipientPhone) {
    res.status(400);
    throw new Error('Phone number is required');
  }

  // Send WhatsApp message
  const result = await sendWhatsAppMessage(recipientPhone, message);

  if (!result.success) {
    res.status(400);
    throw new Error(result.message || 'Failed to send WhatsApp message');
  }

  // Optionally save to database as a message record
  if (receiver_id) {
    await Message.create({
      sender_id: req.user.id,
      receiver_id: receiver_id,
      chat_room: `whatsapp_${req.user.id}_${receiver_id}`,
      message_type: 'text',
      content: {
        text: message
      },
      metadata: {
        whatsapp_message_id: result.message_id,
        sent_via: 'whatsapp'
      }
    });
  }

  res.json({
    success: true,
    message: 'WhatsApp message sent successfully',
    data: {
      message_id: result.message_id,
      phone_number: formatPhoneNumber(recipientPhone)
    }
  });
});

// @desc    Generate WhatsApp link
// @route   GET /api/whatsapp/link
// @access  Private
export const getWhatsAppLink = asyncHandler(async (req, res) => {
  const { receiver_id, phone_number, message } = req.query;

  let recipientPhone = phone_number;

  // If receiver_id is provided, get phone from user
  if (receiver_id && !phone_number) {
    const receiver = await User.findById(receiver_id);
    if (!receiver) {
      res.status(404);
      throw new Error('Receiver not found');
    }

    recipientPhone = receiver.contact?.phone;
    if (!recipientPhone) {
      res.status(400);
      throw new Error('Receiver does not have a phone number');
    }
  }

  if (!recipientPhone) {
    res.status(400);
    throw new Error('Phone number is required');
  }

  const link = generateWhatsAppLink(recipientPhone, message || '');

  res.json({
    success: true,
    data: {
      link,
      phone_number: formatPhoneNumber(recipientPhone)
    }
  });
});

// @desc    WhatsApp webhook verification (GET)
// @route   GET /api/whatsapp/webhook
// @access  Public
export const verifyWebhook = asyncHandler(async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === WHATSAPP_VERIFY_TOKEN) {
    console.log('WhatsApp webhook verified');
    res.status(200).send(challenge);
  } else {
    res.status(403).send('Forbidden');
  }
});

// @desc    WhatsApp webhook handler (POST)
// @route   POST /api/whatsapp/webhook
// @access  Public
export const handleWebhook = asyncHandler(async (req, res) => {
  // Parse body (it comes as raw buffer from express.raw middleware)
  let body = req.body;
  if (Buffer.isBuffer(body)) {
    try {
      body = JSON.parse(body.toString());
    } catch (error) {
      console.error('Error parsing webhook body:', error);
      return res.status(400).send('Invalid JSON');
    }
  }

  // Verify webhook signature if needed
  // const signature = req.headers['x-hub-signature-256'];
  // if (!verifyWebhookSignature(signature, body)) {
  //   return res.status(403).send('Invalid signature');
  // }

  // Handle incoming messages
  if (body.object === 'whatsapp_business_account') {
    body.entry?.forEach((entry) => {
      entry.changes?.forEach((change) => {
        if (change.field === 'messages') {
          const value = change.value;
          
          // Handle incoming message
          if (value.messages) {
            value.messages.forEach((message) => {
              handleIncomingMessage(message, value.contacts?.[0]);
            });
          }

          // Handle status updates
          if (value.statuses) {
            value.statuses.forEach((status) => {
              handleStatusUpdate(status);
            });
          }
        }
      });
    });
  } else {
    console.log('Received webhook with unknown object type:', body.object);
  }

  // Always return 200 to acknowledge receipt
  res.status(200).send('OK');
});

// Helper function to handle incoming messages
const handleIncomingMessage = async (message, contact) => {
  try {
    const phoneNumber = message.from;
    const messageText = message.text?.body || '';
    const messageId = message.id;

    // Find user by phone number
    const user = await User.findOne({
      'contact.phone': { $regex: phoneNumber.replace(/\D/g, '') }
    });

    if (user) {
      // Save message to database
      // You can create a conversation or link it to existing chat
      console.log(`Incoming WhatsApp message from ${user.name}: ${messageText}`);
      
      // TODO: Create message record and notify user
    }
  } catch (error) {
    console.error('Error handling incoming WhatsApp message:', error);
  }
};

// Helper function to handle status updates
const handleStatusUpdate = async (status) => {
  try {
    const messageId = status.id;
    const statusType = status.status; // sent, delivered, read, failed

    // Update message status in database if needed
    await Message.updateOne(
      { 'metadata.whatsapp_message_id': messageId },
      {
        $set: {
          'metadata.whatsapp_status': statusType,
          'metadata.whatsapp_status_updated_at': new Date()
        }
      }
    );
  } catch (error) {
    console.error('Error handling WhatsApp status update:', error);
  }
};

