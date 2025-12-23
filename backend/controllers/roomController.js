import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Room from '../models/Room.js';
import Hostel from '../models/Hostel.js';

// @desc    Get all rooms
// @route   GET /api/rooms
// @access  Public
export const getRooms = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    hostel_id, 
    type, 
    available_only = false,
    min_price,
    max_price
  } = req.query;

  const query = {};

  // Add filters
  if (hostel_id) {
    query.hostel_id = hostel_id;
  } else {
    // If no specific hostel_id, only show rooms from approved, active hostels
    const approvedHostels = await Hostel.find({ 
      approval_status: 'approved',
      is_active: true 
    }).select('_id');
    const approvedHostelIds = approvedHostels.map(h => h._id);
    query.hostel_id = { $in: approvedHostelIds };
  }
  
  if (type) query.type = type;
  if (available_only === 'true') query.is_available = true;
  
  if (min_price || max_price) {
    query['price.semester'] = {};
    if (min_price) query['price.semester'].$gte = parseInt(min_price);
    if (max_price) query['price.semester'].$lte = parseInt(max_price);
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { floor: 1, room_number: 1 },
    populate: [
      { path: 'hostel_id', select: 'name location contact_info approval_status is_active' },
      { path: 'occupants', select: 'name email' }
    ]
  };

  const rooms = await Room.paginate(query, options);

  res.json({
    success: true,
    data: rooms
  });
});

// @desc    Get single room
// @route   GET /api/rooms/:id
// @access  Public
export const getRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id)
    .populate('hostel_id', 'name location amenities contact_info')
    .populate('occupants', 'name email contact profile_image');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  res.json({
    success: true,
    data: room
  });
});

// @desc    Create new room
// @route   POST /api/rooms
// @access  Private (Admin, Manager)
export const createRoom = asyncHandler(async (req, res) => {
  const {
    hostel_id,
    room_number,
    type,
    capacity,
    price,
    amenities,
    images,
    floor,
    notes
  } = req.body;

  // Check if hostel exists and user has permission
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to create rooms in this hostel');
  }

  // Check if room number already exists in this hostel
  const existingRoom = await Room.findOne({ hostel_id, room_number });
  if (existingRoom) {
    res.status(400);
    throw new Error('Room number already exists in this hostel');
  }

  const room = await Room.create({
    hostel_id,
    room_number,
    type,
    capacity,
    price,
    available_slots: capacity,
    amenities,
    images,
    floor,
    notes
  });

  const populatedRoom = await Room.findById(room._id)
    .populate('hostel_id', 'name location');

  res.status(201).json({
    success: true,
    message: 'Room created successfully',
    data: populatedRoom
  });
});

// @desc    Bulk create rooms (Auto-generate)
// @route   POST /api/rooms/bulk
// @access  Private (Admin, Manager)
export const bulkCreateRooms = asyncHandler(async (req, res) => {
  const {
    hostel_id,
    roomGenerationConfig
  } = req.body;

  // Check if hostel exists and user has permission
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to create rooms in this hostel');
  }

  const { totalRooms, numFloors, maleRooms, femaleRooms, floorConfigurations } = roomGenerationConfig;

  // Validate inputs
  if (maleRooms + femaleRooms !== totalRooms) {
    res.status(400);
    throw new Error('Male and female room counts must sum to total rooms');
  }

  if (floorConfigurations.length !== numFloors) {
    res.status(400);
    throw new Error('Floor configurations must match number of floors');
  }

  // Generate rooms
  const rooms = [];
  let roomNumber = 1;

  // Generate male rooms first
  for (let i = 0; i < maleRooms; i++) {
    const floor = floorConfigurations[i % numFloors].floor;
    const capacity = floorConfigurations[i % numFloors].capacityPerRoom;
    
    // Determine room type based on capacity
    let type = 'dormitory';
    if (capacity === 1) type = 'single';
    else if (capacity === 2) type = 'double';
    else if (capacity === 3) type = 'triple';
    else if (capacity === 4) type = 'quad';

    rooms.push({
      hostel_id,
      room_number: `M${String(roomNumber).padStart(3, '0')}`, // M001, M002, etc.
      type,
      gender: 'male',
      capacity,
      price: {
        semester: hostel.price_per_room?.semester || 0,
        yearly: hostel.price_per_room?.yearly || 0
      },
      available_slots: capacity,
      floor,
      is_available: true,
      maintenance_status: 'good'
    });
    roomNumber++;
  }

  // Generate female rooms
  for (let i = 0; i < femaleRooms; i++) {
    const floor = floorConfigurations[(maleRooms + i) % numFloors].floor;
    const capacity = floorConfigurations[(maleRooms + i) % numFloors].capacityPerRoom;
    
    // Determine room type based on capacity
    let type = 'dormitory';
    if (capacity === 1) type = 'single';
    else if (capacity === 2) type = 'double';
    else if (capacity === 3) type = 'triple';
    else if (capacity === 4) type = 'quad';

    rooms.push({
      hostel_id,
      room_number: `F${String(roomNumber - maleRooms).padStart(3, '0')}`, // F001, F002, etc.
      type,
      gender: 'female',
      capacity,
      price: {
        semester: hostel.price_per_room?.semester || 0,
        yearly: hostel.price_per_room?.yearly || 0
      },
      available_slots: capacity,
      floor,
      is_available: true,
      maintenance_status: 'good'
    });
    roomNumber++;
  }

  // Insert all rooms at once
  const createdRooms = await Room.insertMany(rooms);

  res.status(201).json({
    success: true,
    message: `${createdRooms.length} rooms created successfully`,
    data: {
      count: createdRooms.length,
      rooms: createdRooms
    }
  });
});

// @desc    Update room
// @route   PUT /api/rooms/:id
// @access  Private (Admin, Manager - own hostel)
export const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id).populate('hostel_id');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && room.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this room');
  }

  // Prevent updating capacity if room is occupied
  if (req.body.capacity && req.body.capacity < room.occupants.length) {
    res.status(400);
    throw new Error('New capacity cannot be less than current occupancy');
  }

  // Update room fields manually to ensure pre-save hook runs
  // This ensures status, available_slots, and is_available are recalculated correctly
  
  // Update basic fields
  if (req.body.room_number !== undefined) room.room_number = req.body.room_number;
  if (req.body.type !== undefined) room.type = req.body.type;
  if (req.body.gender !== undefined) room.gender = req.body.gender;
  if (req.body.block !== undefined) room.block = req.body.block;
  if (req.body.floor !== undefined) room.floor = req.body.floor;
  if (req.body.amenities !== undefined) room.amenities = req.body.amenities;
  if (req.body.images !== undefined) room.images = req.body.images;
  if (req.body.notes !== undefined) room.notes = req.body.notes;
  
  // Update price
  if (req.body.price !== undefined) {
    if (req.body.price.semester !== undefined) room.price.semester = req.body.price.semester;
    if (req.body.price.yearly !== undefined) room.price.yearly = req.body.price.yearly;
  }
  
  // Update maintenance status
  if (req.body.maintenance_status !== undefined) {
    room.maintenance_status = req.body.maintenance_status;
  }
  
  // Update capacity (if changing)
  if (req.body.capacity !== undefined) {
    const newCapacity = parseInt(req.body.capacity);
    const oldCapacity = room.capacity;
    room.capacity = newCapacity;
    
    // If capacity is changing, automatically update price to match the price for the new capacity
    if (newCapacity !== oldCapacity) {
      // Find a room with the new capacity to get the price for that capacity
      const referenceRoom = await Room.findOne({
        hostel_id: room.hostel_id,
        capacity: newCapacity
      }).select('price');
      
      if (referenceRoom && referenceRoom.price) {
        // Update price to match the price for the new capacity
        room.price = {
          semester: referenceRoom.price.semester,
          yearly: referenceRoom.price.yearly
        };
      }
    }
  }
  
  // Handle reservation fields
  if (req.body.reservedBy !== undefined) room.reservedBy = req.body.reservedBy;
  if (req.body.reservedUntil !== undefined) room.reservedUntil = req.body.reservedUntil;
  
  // Handle status - the pre-save hook will automatically recalculate status based on occupancy
  // However, if manager manually sets status to 'maintenance', ensure maintenance_status reflects this
  if (req.body.status === 'maintenance' && room.maintenance_status === 'good') {
    // If manager sets status to maintenance but maintenance_status is still 'good',
    // update maintenance_status to trigger maintenance status
    room.maintenance_status = 'needs_repair';
  }
  
  // If manager sets status to 'reserved', we need to set reservedBy/reservedUntil
  // For now, we'll let the pre-save hook handle status calculation
  // The pre-save hook will set status to 'reserved' if reservedBy and reservedUntil are set
  
  // Save the room - this will trigger the pre-save hook which will:
  // 1. Recalculate available_slots based on capacity - occupants.length
  // 2. Recalculate is_available based on available_slots and maintenance_status
  // 3. Recalculate status based on occupancy, maintenance, and reservation
  await room.save();
  
  // Populate and return
  const updatedRoom = await Room.findById(room._id)
    .populate('hostel_id', 'name location')
    .populate('occupants', 'name email');

  res.json({
    success: true,
    message: 'Room updated successfully',
    data: updatedRoom
  });
});

// @desc    Delete room
// @route   DELETE /api/rooms/:id
// @access  Private (Admin, Manager - own hostel)
export const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id).populate('hostel_id');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && room.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this room');
  }

  // Check if room has occupants
  if (room.occupants.length > 0) {
    res.status(400);
    throw new Error('Cannot delete room with current occupants');
  }

  await Room.findByIdAndDelete(req.params.id);

  res.json({
    success: true,
    message: 'Room deleted successfully'
  });
});

// @desc    Get rooms by hostel
// @route   GET /api/hostels/:hostelId/rooms
// @access  Public
export const getRoomsByHostel = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { available_only = false, type } = req.query;

  const query = { hostel_id: hostelId };
  
  if (available_only === 'true') query.is_available = true;
  if (type) query.type = type;

  const rooms = await Room.find(query)
    .populate('hostel_id', 'name location contact_info approval_status is_active')
    .populate('occupants', 'name email profile_image')
    .sort({ floor: 1, room_number: 1 });

  res.json({
    success: true,
    data: rooms
  });
});

// \n// Block & Floor Management (manager operations)\n// \n
// @desc    Create a new block with initial floors/rooms (or single floor)
// @route   POST /api/rooms/hostels/:hostelId/blocks
// @access  Private (Admin, Manager - own hostel)
export const createBlock = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { name, floors = [] } = req.body; // floors: [{ number, roomsCount, capacity, gender, price }]

  if (!name || !name.trim()) {
    res.status(400);
    throw new Error('Block name is required');
  }

  const trimmedName = name.trim();

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to modify this hostel');
  }

  // Check block existence
  const existing = await Room.findOne({ hostel_id: hostelId, block: trimmedName });
  if (existing) {
    res.status(400);
    throw new Error('A block with this name already exists');
  }

  const roomsToCreate = [];
  const floorsArray = Array.isArray(floors) ? floors : [];
  if (floorsArray.length === 0) {
    // Create an empty block with one placeholder available room on floor 1
    roomsToCreate.push({
      hostel_id: hostelId,
      block: trimmedName,
      floor: 1,
      room_number: `${trimmedName}101`,
      type: 'double',
      gender: 'mixed',
      capacity: 2,
      price: {
        semester: hostel.price_per_room?.semester || 0,
        yearly: hostel.price_per_room?.yearly || 0
      },
      available_slots: 2,
      is_available: true,
      maintenance_status: 'good'
    });
  } else {
    for (const floorDef of floorsArray) {
      const roomsCount = Math.max(1, parseInt(floorDef.roomsCount || 0));
      const capacity = Math.max(1, parseInt(floorDef.capacity || 2));
      const gender = floorDef.gender || 'mixed';
      const floorNumber = Math.max(1, parseInt(floorDef.number || 1));
      let type = 'dormitory';
      if (capacity === 1) type = 'single';
      else if (capacity === 2) type = 'double';
      else if (capacity === 3) type = 'triple';
      else if (capacity === 4) type = 'quad';

      for (let i = 1; i <= roomsCount; i++) {
        const roomNumber = `${trimmedName}${floorNumber}${String(i).padStart(2, '0')}`;
        roomsToCreate.push({
          hostel_id: hostelId,
          block: trimmedName,
          floor: floorNumber,
          room_number: roomNumber,
          type,
          gender,
          capacity,
          price: {
            semester: hostel.price_per_room?.semester || 0,
            yearly: hostel.price_per_room?.yearly || 0
          },
          available_slots: capacity,
          is_available: true,
          maintenance_status: 'good'
        });
      }
    }
  }

  if (roomsToCreate.length === 0) {
    res.status(400);
    throw new Error('At least one room must be created');
  }

  const created = await Room.insertMany(roomsToCreate);
  res.status(201).json({ success: true, message: 'Block created successfully', data: { count: created.length } });
});

// @desc    Rename a block (updates Room.block for all rooms)
// @route   PATCH /api/rooms/hostels/:hostelId/blocks/:blockName
// @access  Private (Admin, Manager - own hostel)
export const renameBlock = asyncHandler(async (req, res) => {
  const { hostelId, blockName } = req.params;
  const { newName } = req.body;

  // Decode URL-encoded block name
  const decodedBlockName = decodeURIComponent(blockName);

  if (!newName || !newName.trim()) {
    res.status(400);
    throw new Error('New block name is required');
  }

  const trimmedNewName = newName.trim();

  // Prevent renaming to the same name
  if (decodedBlockName === trimmedNewName) {
    res.status(400);
    throw new Error('New name must be different from current name');
  }

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to modify this hostel');
  }

  // Check if block exists
  const blockExists = await Room.findOne({ hostel_id: hostelId, block: decodedBlockName });
  if (!blockExists) {
    res.status(404);
    throw new Error(`Block "${decodedBlockName}" not found`);
  }

  // Ensure no conflict with another block name
  const conflict = await Room.findOne({ hostel_id: hostelId, block: trimmedNewName });
  if (conflict) {
    res.status(400);
    throw new Error('Another block with the new name already exists');
  }

  const result = await Room.updateMany({ hostel_id: hostelId, block: decodedBlockName }, { $set: { block: trimmedNewName } });
  
  if (result.matchedCount === 0) {
    res.status(404);
    throw new Error('No rooms found in this block');
  }

  res.json({ success: true, message: 'Block renamed successfully', data: { matched: result.matchedCount, modified: result.modifiedCount } });
});

// @desc    Delete a block (removes all rooms in block if no occupants)
// @route   DELETE /api/rooms/hostels/:hostelId/blocks/:blockName
// @access  Private (Admin, Manager - own hostel)
export const deleteBlock = asyncHandler(async (req, res) => {
  const { hostelId, blockName } = req.params;

  // Decode URL-encoded block name
  const decodedBlockName = decodeURIComponent(blockName);

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to modify this hostel');
  }

  // Check if block exists
  const blockExists = await Room.findOne({ hostel_id: hostelId, block: decodedBlockName });
  if (!blockExists) {
    res.status(404);
    throw new Error('Block not found');
  }

  // Check for occupied rooms
  const occupied = await Room.findOne({ 
    hostel_id: hostelId, 
    block: decodedBlockName, 
    $or: [
      { 'occupants.0': { $exists: true } },
      { occupants: { $exists: true, $not: { $size: 0 } } }
    ]
  });
  
  if (occupied) {
    res.status(400);
    throw new Error('Cannot delete block with occupied rooms. Please move occupants first.');
  }

  const result = await Room.deleteMany({ hostel_id: hostelId, block: decodedBlockName });
  
  if (result.deletedCount === 0) {
    res.status(404);
    throw new Error('No rooms found in this block');
  }

  res.json({ success: true, message: 'Block deleted successfully', data: { deleted: result.deletedCount } });
});

// @desc    Add a floor to an existing block (create rooms)
// @route   POST /api/rooms/hostels/:hostelId/blocks/:blockName/floors
// @access  Private (Admin, Manager - own hostel)
export const addFloor = asyncHandler(async (req, res) => {
  const { hostelId, blockName } = req.params;
  const { number, roomsCount, capacity = 2, gender = 'mixed' } = req.body;

  // Decode URL-encoded block name
  const decodedBlockName = decodeURIComponent(blockName);

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to modify this hostel');
  }

  // Verify block exists
  const blockExists = await Room.findOne({ hostel_id: hostelId, block: decodedBlockName });
  if (!blockExists) {
    res.status(404);
    throw new Error('Block not found. Please create the block first.');
  }

  const floorNumber = parseInt(number);
  if (!floorNumber || floorNumber < 1) {
    res.status(400);
    throw new Error('Valid floor number (>= 1) is required');
  }

  // If any room already exists on this floor in block, prevent duplicates
  const exists = await Room.findOne({ hostel_id: hostelId, block: decodedBlockName, floor: floorNumber });
  if (exists) {
    res.status(400);
    throw new Error('This floor already exists for the selected block');
  }

  const count = Math.max(1, parseInt(roomsCount || 0));
  const cap = Math.max(1, parseInt(capacity));
  let type = 'dormitory';
  if (cap === 1) type = 'single';
  else if (cap === 2) type = 'double';
  else if (cap === 3) type = 'triple';
  else if (cap === 4) type = 'quad';

  const rooms = [];
  for (let i = 1; i <= count; i++) {
    const roomNumber = `${decodedBlockName}${floorNumber}${String(i).padStart(2, '0')}`;
    rooms.push({
      hostel_id: hostelId,
      block: decodedBlockName,
      floor: floorNumber,
      room_number: roomNumber,
      type,
      gender,
      capacity: cap,
      price: {
        semester: hostel.price_per_room?.semester || 0,
        yearly: hostel.price_per_room?.yearly || 0
      },
      available_slots: cap,
      is_available: true,
      maintenance_status: 'good'
    });
  }

  const created = await Room.insertMany(rooms);
  res.status(201).json({ success: true, message: 'Floor added successfully', data: { count: created.length } });
});

// @desc    Delete a floor from a block (removes rooms on that floor if no occupants)
// @route   DELETE /api/rooms/hostels/:hostelId/blocks/:blockName/floors/:floorNumber
// @access  Private (Admin, Manager - own hostel)
export const deleteFloor = asyncHandler(async (req, res) => {
  const { hostelId, blockName, floorNumber } = req.params;

  // Decode URL-encoded block name
  const decodedBlockName = decodeURIComponent(blockName);
  const floorNum = parseInt(floorNumber);

  if (!floorNum || floorNum < 1) {
    res.status(400);
    throw new Error('Valid floor number is required');
  }

  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to modify this hostel');
  }

  // Check if floor exists
  const floorExists = await Room.findOne({ hostel_id: hostelId, block: decodedBlockName, floor: floorNum });
  if (!floorExists) {
    res.status(404);
    throw new Error('Floor not found in this block');
  }

  // Check for occupied rooms
  const occupied = await Room.findOne({ 
    hostel_id: hostelId, 
    block: decodedBlockName, 
    floor: floorNum,
    $or: [
      { 'occupants.0': { $exists: true } },
      { occupants: { $exists: true, $not: { $size: 0 } } }
    ]
  });
  
  if (occupied) {
    res.status(400);
    throw new Error('Cannot delete floor with occupied rooms. Please move occupants first.');
  }

  const result = await Room.deleteMany({ hostel_id: hostelId, block: decodedBlockName, floor: floorNum });
  
  if (result.deletedCount === 0) {
    res.status(404);
    throw new Error('No rooms found on this floor');
  }

  res.json({ success: true, message: 'Floor deleted successfully', data: { deleted: result.deletedCount } });
});

// @desc    Update room maintenance status
// @route   PUT /api/rooms/:id/maintenance
// @access  Private (Admin, Manager - own hostel)
export const updateMaintenanceStatus = asyncHandler(async (req, res) => {
  const { maintenance_status, notes } = req.body;
  
  const room = await Room.findById(req.params.id).populate('hostel_id');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && room.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this room');
  }

  room.maintenance_status = maintenance_status;
  if (notes) room.notes = notes;

  await room.save();

  res.json({
    success: true,
    message: 'Maintenance status updated successfully',
    data: room
  });
});

// @desc    Get room availability calendar
// @route   GET /api/rooms/:id/availability
// @access  Public
export const getRoomAvailability = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  
  const room = await Room.findById(req.params.id);
  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // For now, return basic availability info
  // In a real implementation, you'd check booking conflicts
  const availability = {
    room_id: room._id,
    room_number: room.room_number,
    is_available: room.is_available,
    available_slots: room.available_slots,
    maintenance_status: room.maintenance_status,
    next_available_date: room.is_available ? new Date() : null
  };

  res.json({
    success: true,
    data: availability
  });
});

// @desc    Bulk update room prices by capacity
// @route   PUT /api/rooms/bulk-prices
// @access  Private (Admin, Manager)
export const bulkUpdateRoomPrices = asyncHandler(async (req, res) => {
  const { hostel_id, price_updates } = req.body;

  // Validate inputs
  if (!hostel_id) {
    res.status(400);
    throw new Error('Hostel ID is required');
  }

  if (!price_updates || !Array.isArray(price_updates) || price_updates.length === 0) {
    res.status(400);
    throw new Error('Price updates array is required');
  }

  // Check if hostel exists and user has permission
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update rooms in this hostel');
  }

  let totalUpdated = 0;
  const updateResults = [];

  // Process each price update
  for (const update of price_updates) {
    const { capacity, semester_price, yearly_price } = update;

    if (!capacity || capacity < 1 || capacity > 10) {
      continue; // Skip invalid capacity
    }

    if (semester_price === undefined && yearly_price === undefined) {
      continue; // Skip if no prices provided
    }

    // Build update object - ensure both prices are set even if one is undefined
    const updateObj = {};
    if (semester_price !== undefined && semester_price !== null && semester_price !== '') {
      updateObj['price.semester'] = parseFloat(semester_price);
    }
    if (yearly_price !== undefined && yearly_price !== null && yearly_price !== '') {
      updateObj['price.yearly'] = parseFloat(yearly_price);
    }

    // Skip if no valid prices to update
    if (Object.keys(updateObj).length === 0) {
      continue;
    }

    // Update all rooms with this capacity in this hostel
    // Convert hostel_id to ObjectId if it's a string
    const hostelObjectId = typeof hostel_id === 'string' 
      ? new mongoose.Types.ObjectId(hostel_id)
      : hostel_id;

    // Ensure capacity is a number for exact matching
    const capacityNum = parseInt(capacity);
    
    // Query to match rooms - use exact number match
    const query = { 
      hostel_id: hostelObjectId,
      capacity: capacityNum
    };

    // Debug: Log what we're trying to update
    console.log(`Updating rooms with capacity ${capacityNum} in hostel ${hostelObjectId}`, updateObj);

    const result = await Room.updateMany(
      query,
      { $set: updateObj }
    );

    // Debug: Log the result
    console.log(`Matched: ${result.matchedCount}, Modified: ${result.modifiedCount} for capacity ${capacityNum}`);

    totalUpdated += result.modifiedCount;
    updateResults.push({
      capacity,
      rooms_updated: result.modifiedCount,
      rooms_matched: result.matchedCount,
      semester_price: semester_price !== undefined && semester_price !== null && semester_price !== '' ? parseFloat(semester_price) : null,
      yearly_price: yearly_price !== undefined && yearly_price !== null && yearly_price !== '' ? parseFloat(yearly_price) : null
    });
  }

  res.json({
    success: true,
    message: `Updated prices for ${totalUpdated} rooms`,
    data: {
      total_rooms_updated: totalUpdated,
      updates: updateResults
    }
  });
});

// @desc    Fix all rooms availability (recalculate available_slots and is_available)
// @route   POST /api/rooms/fix-availability
// @access  Private (Admin, Manager)
export const fixAllRoomsAvailability = asyncHandler(async (req, res) => {
  // Check authorization - only admin or manager can run this
  if (req.user.role !== 'admin' && req.user.role !== 'manager') {
    res.status(403);
    throw new Error('Not authorized to fix room availability');
  }

  // Get all rooms
  const rooms = await Room.find({});
  let fixedCount = 0;
  let updatedRooms = [];

  for (const room of rooms) {
    // Recalculate available_slots
    const correctAvailableSlots = room.capacity - (room.occupants?.length || 0);
    
    // Determine correct is_available
    const correctIsAvailable = correctAvailableSlots > 0 && room.maintenance_status === 'good';
    
    // Only update if values are incorrect
    if (room.available_slots !== correctAvailableSlots || room.is_available !== correctIsAvailable) {
      const oldAvailableSlots = room.available_slots;
      const oldIsAvailable = room.is_available;
      
      room.available_slots = correctAvailableSlots;
      room.is_available = correctIsAvailable;
      await room.save();
      fixedCount++;
      updatedRooms.push({
        room_id: room._id,
        room_number: room.room_number,
        old_available_slots: oldAvailableSlots,
        new_available_slots: correctAvailableSlots,
        old_is_available: oldIsAvailable,
        new_is_available: correctIsAvailable
      });
    }
  }

  res.json({
    success: true,
    message: `Fixed availability for ${fixedCount} out of ${rooms.length} rooms`,
    data: {
      total_rooms: rooms.length,
      fixed_count: fixedCount,
      updated_rooms: updatedRooms
    }
  });
});
