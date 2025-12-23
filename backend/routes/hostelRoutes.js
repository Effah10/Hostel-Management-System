import express from 'express';
import {
  getHostels,
  getHostel,
  createHostel,
  updateHostel,
  deleteHostel,
  getHostelStats,
  getNearbyHostels,
  createHostelWithStructure,
  getHostelStructure,
  approveHostel,
  rejectHostel,
  getPendingHostels,
  uploadHostelImages
} from '../controllers/hostelController.js';
import { protect, authorize, authorizeHostelManager } from '../middleware/authMiddleware.js';
import { uploadHostelImages as uploadImagesMiddleware } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Public routes
router.get('/', getHostels);
router.get('/nearby', getNearbyHostels);
router.get('/:id', getHostel);
router.get('/:id/structure', getHostelStructure);

// Protected routes
router.post('/', protect, authorize('admin', 'manager'), createHostel);
router.post('/with-structure', protect, authorize('admin', 'manager'), createHostelWithStructure);
router.post('/:id/images', protect, authorize('admin', 'manager'), uploadImagesMiddleware, uploadHostelImages);
router.put('/:id', protect, authorize('admin', 'manager'), updateHostel);
router.delete('/:id', protect, authorize('admin', 'manager'), deleteHostel);
router.get('/:id/stats', protect, authorizeHostelManager(), getHostelStats);

// Admin-only routes for approval
router.get('/pending', protect, authorize('admin'), getPendingHostels);
router.put('/:id/approve', protect, authorize('admin'), approveHostel);
router.put('/:id/reject', protect, authorize('admin'), rejectHostel);

export default router;
