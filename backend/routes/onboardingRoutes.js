import express from 'express';
import {
  getOnboardingProgress,
  verifyEmail,
  resendVerificationEmail,
  updatePersonalInfo,
  completeHostelInfo,
  completePaymentSetup,
  sendPhoneOTP,
  verifyPhoneOTP,
  getPendingApprovals,
  approveManager,
  rejectManager
} from '../controllers/onboardingController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.get('/verify-email/:token', verifyEmail);

// Protected routes (managers only)
router.use(protect);
router.use(authorize('manager'));

router.get('/progress', getOnboardingProgress);
router.post('/resend-verification', resendVerificationEmail);
router.put('/personal-info', updatePersonalInfo);
router.post('/complete-hostel-info', completeHostelInfo);
router.post('/complete-payment-setup', completePaymentSetup);
router.post('/send-phone-otp', sendPhoneOTP);
router.post('/verify-phone-otp', verifyPhoneOTP);

// Admin routes for manager approval
router.get('/pending-approvals', protect, authorize('admin'), getPendingApprovals);
router.patch('/:userId/approve', protect, authorize('admin'), approveManager);
router.patch('/:userId/reject', protect, authorize('admin'), rejectManager);

export default router;

