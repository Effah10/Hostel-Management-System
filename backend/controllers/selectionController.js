import asyncHandler from 'express-async-handler';
import Selection from '../models/Selection.js';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';

// @desc    Add hostel to selection
// @route   POST /api/selections
// @access  Private (Student)
export const addToSelection = asyncHandler(async (req, res) => {
  const { hostel_id, notes } = req.body;

  // Check if hostel exists and is active
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel || !hostel.is_active) {
    res.status(404);
    throw new Error('Hostel not found or is inactive');
  }

  // Check if already in selection
  const existingSelection = await Selection.findOne({
    student_id: req.user.id,
    hostel_id
  });

  if (existingSelection) {
    res.status(400);
    throw new Error('Hostel already in your selection');
  }

  const selection = await Selection.create({
    student_id: req.user.id,
    hostel_id,
    notes
  });

  const populatedSelection = await Selection.findById(selection._id)
    .populate({
      path: 'hostel_id',
      select: 'name location description images amenities contact_info rating'
    });

  res.status(201).json({
    success: true,
    message: 'Hostel added to selection',
    data: populatedSelection
  });
});

// @desc    Get user's selections
// @route   GET /api/selections
// @access  Private (Student)
export const getSelections = asyncHandler(async (req, res) => {
  const selections = await Selection.find({ student_id: req.user.id })
    .populate({
      path: 'hostel_id',
      select: 'name location description images amenities contact_info rating'
    })
    .sort({ createdAt: -1 });

  // Get available rooms count for each hostel
  const selectionsWithRooms = await Promise.all(
    selections.map(async (selection) => {
      if (!selection.hostel_id) {
        return selection;
      }

      const availableRooms = await Room.countDocuments({
        hostel_id: selection.hostel_id._id,
        is_available: true
      });

      const rooms = await Room.find({
        hostel_id: selection.hostel_id._id,
        is_available: true
      }).select('room_number type price capacity available_slots');

      return {
        ...selection.toObject(),
        available_rooms: availableRooms,
        rooms: rooms
      };
    })
  );

  res.json({
    success: true,
    data: selectionsWithRooms
  });
});

// @desc    Remove hostel from selection
// @route   DELETE /api/selections/:id
// @access  Private (Student)
export const removeFromSelection = asyncHandler(async (req, res) => {
  const selection = await Selection.findById(req.params.id);

  if (!selection) {
    res.status(404);
    throw new Error('Selection not found');
  }

  // Check authorization
  if (selection.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to remove this selection');
  }

  await selection.deleteOne();

  res.json({
    success: true,
    message: 'Hostel removed from selection'
  });
});

// @desc    Remove hostel from selection by hostel_id
// @route   DELETE /api/selections/hostel/:hostel_id
// @access  Private (Student)
export const removeFromSelectionByHostelId = asyncHandler(async (req, res) => {
  const selection = await Selection.findOne({
    student_id: req.user.id,
    hostel_id: req.params.hostel_id
  });

  if (!selection) {
    res.status(404);
    throw new Error('Selection not found');
  }

  await selection.deleteOne();

  res.json({
    success: true,
    message: 'Hostel removed from selection'
  });
});

// @desc    Clear all selections
// @route   DELETE /api/selections
// @access  Private (Student)
export const clearSelections = asyncHandler(async (req, res) => {
  await Selection.deleteMany({ student_id: req.user.id });

  res.json({
    success: true,
    message: 'All selections cleared'
  });
});

// @desc    Update selection notes
// @route   PUT /api/selections/:id
// @access  Private (Student)
export const updateSelection = asyncHandler(async (req, res) => {
  const { notes } = req.body;

  const selection = await Selection.findById(req.params.id);

  if (!selection) {
    res.status(404);
    throw new Error('Selection not found');
  }

  // Check authorization
  if (selection.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this selection');
  }

  selection.notes = notes;
  await selection.save();

  const populatedSelection = await Selection.findById(selection._id)
    .populate({
      path: 'hostel_id',
      select: 'name location description images amenities contact_info rating'
    });

  res.json({
    success: true,
    message: 'Selection updated',
    data: populatedSelection
  });
});

