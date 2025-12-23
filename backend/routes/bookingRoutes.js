import express from 'express';
import {
  createBooking,
  getBookings,
  getBooking,
  updateBookingStatus,
  cancelBooking,
  deleteBooking,
  getBookingStats,
  getMyBooking,
  uploadPaymentProofLegacy,
  uploadPaymentReceipt,
  createBookingByManager,
  searchStudents,
  approveBooking,
  rejectBooking,
  getPendingVerifications,
  downloadBookingReceipt,
  verifyReceipt
} from '../controllers/bookingController.js';
import { protect, authorize, authorizeHostelManager } from '../middleware/authMiddleware.js';
import { uploadReceipt as uploadReceiptMiddleware, uploadPaymentProof as uploadPaymentProofMiddleware } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Public verification endpoint (for QR code scanning)
router.get('/verify/:bookingId', verifyReceipt);

// All other routes are protected
router.use(protect);

// Student routes
router.post('/', authorize('student'), createBooking);
router.get('/my-booking', authorize('student'), getMyBooking);
router.post('/upload-proof', authorize('student'), uploadPaymentProofMiddleware, uploadPaymentProofLegacy);
router.post('/upload-receipt', authorize('student'), uploadReceiptMiddleware, uploadPaymentReceipt);

// Manager/Admin routes for creating bookings
router.post('/manager-create', authorize('admin', 'manager'), createBookingByManager);
router.get('/search-students', authorize('admin', 'manager'), searchStudents);

// All authenticated users can view bookings (with role-based filtering)
router.get('/', getBookings);
router.get('/:bookingId/receipt', downloadBookingReceipt); // Must come before /:id to avoid route conflicts
router.get('/:id', getBooking);

// Manager/Admin routes
router.get('/stats', authorize('admin', 'manager'), getBookingStats);
router.get('/pending-verifications', authorize('admin', 'manager'), getPendingVerifications);
router.put('/:id/status', authorize('admin', 'manager'), updateBookingStatus);
router.patch('/:id/approve', authorize('admin', 'manager'), approveBooking);
router.patch('/:id/reject', authorize('admin', 'manager'), rejectBooking);
router.delete('/:id', authorize('admin', 'manager'), deleteBooking);

// Student can cancel their own booking
router.put('/:id/cancel', authorize('student'), cancelBooking);

export default router;
