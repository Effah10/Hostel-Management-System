import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { verifyHostelAccess, verifyHostelManager } from '../middleware/hostelAccessMiddleware.js';

// Import controllers
import {
  createIssue,
  getHostelIssues,
  getIssueById,
  updateIssueStatus,
  deleteIssue,
  getIssueStats
} from '../controllers/hostelIssueController.js';

import {
  createAnnouncement,
  getHostelAnnouncements,
  getAnnouncementById,
  markAnnouncementAsRead,
  updateAnnouncement,
  deleteAnnouncement,
  getUnreadCount
} from '../controllers/announcementController.js';

import {
  sendMessage,
  getMessages,
  getConversations,
  markMessageAsRead,
  markConversationAsRead,
  deleteMessage
} from '../controllers/hostelMessageController.js';

import {
  getHostelMembers,
  getMemberDetails,
  getHostelStats
} from '../controllers/hostelMemberController.js';

const router = express.Router({ mergeParams: true });

// ==================== ISSUES ROUTES ====================
// All users with hostel access can view issues
router.get('/:hostelId/issues/stats', protect, verifyHostelManager, getIssueStats);
router.get('/:hostelId/issues/:issueId', protect, verifyHostelAccess, getIssueById);
router.get('/:hostelId/issues', protect, verifyHostelAccess, getHostelIssues);
router.post('/:hostelId/issues', protect, verifyHostelAccess, createIssue);

// Only managers can update or delete issues
router.patch('/:hostelId/issues/:issueId', protect, verifyHostelManager, updateIssueStatus);
router.delete('/:hostelId/issues/:issueId', protect, verifyHostelAccess, deleteIssue);

// ==================== ANNOUNCEMENTS ROUTES ====================
// Students can view announcements
router.get('/:hostelId/announcements/unread/count', protect, verifyHostelAccess, getUnreadCount);
router.get('/:hostelId/announcements/:announcementId', protect, verifyHostelAccess, getAnnouncementById);
router.get('/:hostelId/announcements', protect, verifyHostelAccess, getHostelAnnouncements);
router.patch('/:hostelId/announcements/:announcementId/read', protect, verifyHostelAccess, markAnnouncementAsRead);

// Only managers can create, update, or delete announcements
router.post('/:hostelId/announcements', protect, verifyHostelManager, createAnnouncement);
router.put('/:hostelId/announcements/:announcementId', protect, verifyHostelManager, updateAnnouncement);
router.delete('/:hostelId/announcements/:announcementId', protect, verifyHostelManager, deleteAnnouncement);

// ==================== MESSAGES ROUTES ====================
// All users with hostel access can send and view messages
router.get('/:hostelId/messages/conversations', protect, verifyHostelAccess, getConversations);
router.get('/:hostelId/messages', protect, verifyHostelAccess, getMessages);
router.post('/:hostelId/messages', protect, verifyHostelAccess, sendMessage);
router.patch('/:hostelId/messages/:messageId/read', protect, verifyHostelAccess, markMessageAsRead);
router.patch('/:hostelId/messages/conversation/:userId/read', protect, verifyHostelAccess, markConversationAsRead);
router.delete('/:hostelId/messages/:messageId', protect, verifyHostelAccess, deleteMessage);

// ==================== MEMBERS ROUTES ====================
// All users with hostel access can view members
router.get('/:hostelId/members/stats', protect, verifyHostelManager, getHostelStats);
router.get('/:hostelId/members/:userId', protect, verifyHostelAccess, getMemberDetails);
router.get('/:hostelId/members', protect, verifyHostelAccess, getHostelMembers);

export default router;

