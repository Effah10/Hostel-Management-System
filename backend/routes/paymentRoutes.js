import express from 'express';
import {
  initiatePayment,
  handleStripeWebhook,
  uploadReceipt,
  verifyPayment,
  getPaymentHistory,
  getPendingVerifications
} from '../controllers/paymentController.js';
import {
  verifySubaccountCode,
  updateHostelPaymentSettings,
  initializePayment as initializePaystackPayment,
  verifyPayment as verifyPaystackPayment,
  handlePaystackWebhook,
  getPaymentHistory as getPaystackPaymentHistory,
  getPaymentStats
} from '../controllers/paystackController.js';
import { protect, authorize, authorizeHostelManager } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes (webhooks - no auth required)
router.post('/paystack-webhook', handlePaystackWebhook);
router.get('/paystack/verify/:reference', verifyPaystackPayment);

// All other routes are protected
router.use(protect);

// Student routes
router.post('/initiate', authorize('student'), initiatePayment);
router.post('/upload-receipt', authorize('student'), uploadReceipt);

// Manager/Admin routes
router.post('/verify/:paymentId', authorize('admin', 'manager'), verifyPayment);
router.get('/pending-verifications', authorize('admin', 'manager'), getPendingVerifications);

// All authenticated users can view their payment history
router.get('/history', getPaymentHistory);

// Paystack routes
// Manager routes
router.post('/verify-subaccount', authorize('admin', 'manager'), verifySubaccountCode);
router.patch('/hostel-settings', authorize('admin', 'manager'), updateHostelPaymentSettings);
router.get('/paystack/history', authorize('admin', 'manager'), getPaystackPaymentHistory);
router.get('/paystack/stats', authorize('admin', 'manager'), getPaymentStats);

// Student routes
router.post('/paystack/initialize', authorize('student'), initializePaystackPayment);

export default router;
