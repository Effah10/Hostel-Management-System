import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;
const WHATSAPP_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v18.0';
const WHATSAPP_BASE_URL = `https://graph.facebook.com/${WHATSAPP_API_VERSION}`;

/**
 * Format phone number for WhatsApp (E.164 format)
 * @param {string} phoneNumber - Phone number in any format
 * @returns {string} Formatted phone number
 */
export const formatPhoneNumber = (phoneNumber) => {
  // Remove all non-digit characters
  let cleaned = phoneNumber.replace(/\D/g, '');
  
  // If starts with 0, replace with country code (Ghana: 233)
  if (cleaned.startsWith('0')) {
    cleaned = '233' + cleaned.substring(1);
  }
  
  // If doesn't start with country code, assume Ghana (233)
  if (!cleaned.startsWith('233') && !cleaned.startsWith('+')) {
    cleaned = '233' + cleaned;
  }
  
  // Ensure it starts with country code
  if (!cleaned.startsWith('233')) {
    // Try to detect country code
    if (cleaned.length === 10) {
      cleaned = '233' + cleaned;
    }
  }
  
  return cleaned;
};

/**
 * Send text message via WhatsApp
 * @param {string} to - Recipient phone number
 * @param {string} message - Message text
 * @returns {Promise<Object>} API response
 */
export const sendWhatsAppMessage = async (to, message) => {
  if (!WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_ACCESS_TOKEN) {
    throw new Error('WhatsApp credentials not configured');
  }

  try {
    const formattedPhone = formatPhoneNumber(to);
    
    const response = await axios.post(
      `${WHATSAPP_BASE_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: message
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      message_id: response.data.messages[0]?.id,
      data: response.data
    };
  } catch (error) {
    console.error('WhatsApp API Error:', error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.error?.message || 'Failed to send WhatsApp message',
      error: error.response?.data
    };
  }
};

/**
 * Send template message via WhatsApp
 * @param {string} to - Recipient phone number
 * @param {string} templateName - Template name
 * @param {Array} parameters - Template parameters
 * @returns {Promise<Object>} API response
 */
export const sendWhatsAppTemplate = async (to, templateName, parameters = []) => {
  if (!WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_ACCESS_TOKEN) {
    throw new Error('WhatsApp credentials not configured');
  }

  try {
    const formattedPhone = formatPhoneNumber(to);
    
    const response = await axios.post(
      `${WHATSAPP_BASE_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'template',
        template: {
          name: templateName,
          language: {
            code: 'en'
          },
          components: parameters.length > 0 ? [{
            type: 'body',
            parameters: parameters.map(param => ({
              type: 'text',
              text: param
            }))
          }] : []
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      success: true,
      message_id: response.data.messages[0]?.id,
      data: response.data
    };
  } catch (error) {
    console.error('WhatsApp Template Error:', error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.error?.message || 'Failed to send WhatsApp template',
      error: error.response?.data
    };
  }
};

/**
 * Verify webhook signature (for incoming messages)
 * @param {string} signature - Webhook signature
 * @param {Object} body - Request body
 * @returns {boolean} Whether signature is valid
 */
export const verifyWebhookSignature = (signature, body) => {
  if (!WHATSAPP_VERIFY_TOKEN) {
    return false;
  }
  
  const crypto = require('crypto');
  const hash = crypto
    .createHmac('sha256', WHATSAPP_VERIFY_TOKEN)
    .update(JSON.stringify(body))
    .digest('hex');
  
  return hash === signature;
};

/**
 * Generate WhatsApp deep link
 * @param {string} phoneNumber - Phone number
 * @param {string} message - Pre-filled message (optional)
 * @returns {string} WhatsApp deep link URL
 */
export const generateWhatsAppLink = (phoneNumber, message = '') => {
  const formattedPhone = formatPhoneNumber(phoneNumber);
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${formattedPhone}${message ? `?text=${encodedMessage}` : ''}`;
};

export {
  WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_ACCESS_TOKEN,
  WHATSAPP_VERIFY_TOKEN
};

