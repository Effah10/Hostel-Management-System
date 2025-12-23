import express from 'express';
import {
  getRoommates,
  toggleShareContact,
  getMyPrivacySettings,
  getMyRoommates
} from '../controllers/roommateController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// Get roommates for a specific room
// Both students (if they're occupants) and managers can access
router.get('/hostels/:hostelId/rooms/:roomId/roommates', getRoommates);

// User privacy settings
router.get('/users/me/privacy', getMyPrivacySettings);
router.patch('/users/:userId/share-contact', toggleShareContact);

// Shortcut to get current user's roommates
router.get('/users/me/roommates', getMyRoommates);

export default router;


