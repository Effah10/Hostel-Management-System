import express from 'express';
import {
  addToSelection,
  getSelections,
  removeFromSelection,
  removeFromSelectionByHostelId,
  clearSelections,
  updateSelection
} from '../controllers/selectionController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes are protected and only for students
router.use(protect);
router.use(authorize('student'));

// Get all selections for current user
router.get('/', getSelections);

// Add to selection
router.post('/', addToSelection);

// Update selection notes
router.put('/:id', updateSelection);

// Remove from selection by selection ID
router.delete('/:id', removeFromSelection);

// Remove from selection by hostel ID
router.delete('/hostel/:hostel_id', removeFromSelectionByHostelId);

// Clear all selections
router.delete('/', clearSelections);

export default router;

