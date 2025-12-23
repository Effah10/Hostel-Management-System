import express from 'express';
import {
  getRooms,
  getRoom,
  createRoom,
  bulkCreateRooms,
  updateRoom,
  deleteRoom,
  getRoomsByHostel,
  updateMaintenanceStatus,
  getRoomAvailability,
  createBlock,
  renameBlock,
  deleteBlock,
  addFloor,
  deleteFloor,
  fixAllRoomsAvailability,
  bulkUpdateRoomPrices
} from '../controllers/roomController.js';
import { protect, authorize, authorizeHostelManager } from '../middleware/authMiddleware.js';

const router = express.Router();

// Block & floor management (must come before generic routes)
router.post('/hostels/:hostelId/blocks', protect, authorize('admin', 'manager'), createBlock);
router.patch('/hostels/:hostelId/blocks/:blockName', protect, authorize('admin', 'manager'), renameBlock);
router.delete('/hostels/:hostelId/blocks/:blockName', protect, authorize('admin', 'manager'), deleteBlock);
router.post('/hostels/:hostelId/blocks/:blockName/floors', protect, authorize('admin', 'manager'), addFloor);
router.delete('/hostels/:hostelId/blocks/:blockName/floors/:floorNumber', protect, authorize('admin', 'manager'), deleteFloor);

// Public routes
router.get('/', getRooms);
router.get('/hostels/:hostelId/rooms', getRoomsByHostel);
router.get('/:id/availability', getRoomAvailability);
router.get('/:id', getRoom);

// Protected routes
router.post('/', protect, authorize('admin', 'manager'), createRoom);
router.post('/bulk', protect, authorize('admin', 'manager'), bulkCreateRooms);
router.post('/fix-availability', protect, authorize('admin', 'manager'), fixAllRoomsAvailability);
router.put('/bulk-prices', protect, authorize('admin', 'manager'), bulkUpdateRoomPrices);
router.put('/:id', protect, authorize('admin', 'manager'), updateRoom);
router.delete('/:id', protect, authorize('admin', 'manager'), deleteRoom);
router.put('/:id/maintenance', protect, authorizeHostelManager(), updateMaintenanceStatus);

export default router;
