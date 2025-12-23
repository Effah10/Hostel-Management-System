import express from 'express';
import {
  sendMessage,
  getMessages,
  getAllMessages,
  getChatRooms,
  markAsRead,
  editMessage,
  deleteMessage,
  deleteConversation,
  addReaction,
  removeReaction,
  getMessageStats
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// Message operations
router.post('/', sendMessage);
router.get('/', getAllMessages); // Get all messages for current user
router.get('/rooms', getChatRooms);
router.get('/stats', getMessageStats);
router.put('/:chatRoom/read', markAsRead);

// Specific message operations
router.get('/room/:chatRoom', getMessages); // Changed to avoid conflict with /:chatRoom
router.put('/:id', editMessage);
router.delete('/:id', deleteMessage);
router.post('/:id/reaction', addReaction);
router.delete('/:id/reaction', removeReaction);

// Conversation operations
router.delete('/conversation/:chatRoom', deleteConversation);

export default router;
