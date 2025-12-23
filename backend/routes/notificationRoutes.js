import express from 'express';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  createNotification,
  createBulkNotifications,
  getNotificationStats
} from '../controllers/notificationController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// User notification operations
router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.get('/stats', getNotificationStats);
router.put('/mark-all-read', markAllAsRead);
router.delete('/', deleteAllNotifications);

// Specific notification operations
router.put('/:id/read', markAsRead);
router.delete('/:id', deleteNotification);

// Admin/Manager notification creation
router.post('/', authorize('admin', 'manager'), createNotification);
router.post('/bulk', authorize('admin', 'manager'), createBulkNotifications);

export default router;
