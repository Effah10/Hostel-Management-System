import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
const PAYSTACK_PUBLIC_KEY = process.env.PAYSTACK_PUBLIC_KEY;
const PAYSTACK_BASE_URL = 'https://api.paystack.co';

// Create axios instance for Paystack API
const paystackAPI = axios.create({
  baseURL: PAYSTACK_BASE_URL,
  headers: {
    'Authorization': `Bearer ${PAYSTACK_SECRET_KEY}`,
    'Content-Type': 'application/json'
  }
});

/**
 * Verify Paystack subaccount
 * @param {string} subaccountCode - Paystack subaccount code
 * @returns {Promise<Object>} Subaccount details
 */
export const verifySubaccount = async (subaccountCode) => {
  try {
    const response = await paystackAPI.get(`/subaccount/${subaccountCode}`);
    
    if (response.data.status && response.data.data) {
      return {
        success: true,
        data: {
          subaccount_code: response.data.data.subaccount_code,
          business_name: response.data.data.business_name,
          settlement_bank: response.data.data.settlement_bank,
          account_number: response.data.data.account_number,
          percentage_charge: response.data.data.percentage_charge,
          settlement_schedule: response.data.data.settlement_schedule,
          active: response.data.data.active
        }
      };
    }
    
    return {
      success: false,
      message: 'Invalid subaccount response'
    };
  } catch (error) {
    console.error('Paystack subaccount verification error:', error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.message || 'Failed to verify subaccount',
      error: error.response?.data
    };
  }
};

/**
 * Initialize Paystack transaction
 * @param {Object} transactionData - Transaction details
 * @returns {Promise<Object>} Transaction initialization response
 */
export const initializeTransaction = async (transactionData) => {
  try {
    const {
      email,
      amount,
      reference,
      callback_url,
      subaccount_code,
      metadata = {}
    } = transactionData;

    const payload = {
      email,
      amount: Math.round(amount * 100), // Convert to kobo/pesewas
      reference,
      callback_url,
      metadata
    };

    // Add subaccount if provided
    if (subaccount_code) {
      payload.subaccount = subaccount_code;
      payload.bearer = 'subaccount'; // 100% goes to subaccount
    }

    const response = await paystackAPI.post('/transaction/initialize', payload);

    if (response.data.status && response.data.data) {
      return {
        success: true,
        data: {
          authorization_url: response.data.data.authorization_url,
          access_code: response.data.data.access_code,
          reference: response.data.data.reference
        }
      };
    }

    return {
      success: false,
      message: 'Failed to initialize transaction'
    };
  } catch (error) {
    console.error('Paystack transaction initialization error:', error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.message || 'Failed to initialize transaction',
      error: error.response?.data
    };
  }
};

/**
 * Verify Paystack transaction
 * @param {string} reference - Transaction reference
 * @returns {Promise<Object>} Transaction verification response
 */
export const verifyTransaction = async (reference) => {
  try {
    const response = await paystackAPI.get(`/transaction/verify/${reference}`);

    if (response.data.status && response.data.data) {
      const transaction = response.data.data;
      
      return {
        success: true,
        data: {
          reference: transaction.reference,
          status: transaction.status,
          amount: transaction.amount / 100, // Convert from kobo/pesewas
          currency: transaction.currency,
          paid_at: transaction.paid_at,
          created_at: transaction.created_at,
          channel: transaction.channel,
          authorization: transaction.authorization,
          customer: transaction.customer,
          metadata: transaction.metadata,
          fees: transaction.fees,
          subaccount: transaction.subaccount
        }
      };
    }

    return {
      success: false,
      message: 'Transaction verification failed'
    };
  } catch (error) {
    console.error('Paystack transaction verification error:', error.response?.data || error.message);
    return {
      success: false,
      message: error.response?.data?.message || 'Failed to verify transaction',
      error: error.response?.data
    };
  }
};

/**
 * Verify Paystack webhook signature
 * @param {string} signature - Webhook signature from Paystack
 * @param {Object} body - Request body
 * @returns {boolean} Whether signature is valid
 */
export const verifyWebhookSignature = (signature, body) => {
  if (!PAYSTACK_SECRET_KEY) {
    console.error('PAYSTACK_SECRET_KEY is not set');
    return false;
  }
  
  const crypto = require('crypto');
  const hash = crypto
    .createHmac('sha512', PAYSTACK_SECRET_KEY)
    .update(JSON.stringify(body))
    .digest('hex');
  
  return hash === signature;
};

export { PAYSTACK_PUBLIC_KEY, PAYSTACK_SECRET_KEY };

