import express from 'express';
import {
  sendWhatsApp,
  getWhatsAppLink,
  verifyWebhook,
  handleWebhook
} from '../controllers/whatsappController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes (webhooks)
router.get('/webhook', verifyWebhook);
router.post('/webhook', handleWebhook);

// Protected routes
router.use(protect);

// Send WhatsApp message
router.post('/send', authorize('student', 'manager', 'admin'), sendWhatsApp);

// Get WhatsApp link
router.get('/link', authorize('student', 'manager', 'admin'), getWhatsAppLink);

export default router;

