import express from 'express';
import {
  createIssue,
  getIssues,
  getIssue,
  updateIssueStatus,
  assignIssue,
  addFeedback,
  getIssueStats
} from '../controllers/issueController.js';
import { protect, authorize, authorizeHostelManager } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// Student routes
router.post('/', authorize('student'), createIssue);
router.put('/:id/feedback', authorize('student'), addFeedback);

// Manager/Admin routes
router.put('/:id/status', authorize('admin', 'manager'), updateIssueStatus);
router.put('/:id/assign', authorize('admin', 'manager'), assignIssue);
router.get('/stats', authorize('admin', 'manager'), getIssueStats);

// All authenticated users can view issues (with role-based filtering)
router.get('/', getIssues);
router.get('/:id', getIssue);

export default router;
