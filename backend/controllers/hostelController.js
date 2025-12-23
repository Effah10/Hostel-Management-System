import asyncHandler from 'express-async-handler';
import Hostel from '../models/Hostel.js';
import User from '../models/User.js';
import Room from '../models/Room.js';

// @desc    Get all hostels
// @route   GET /api/hostels
// @access  Public
export const getHostels = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, city, search, manager_id, approval_status } = req.query;
  const query = { is_active: true };

  // Add filters
  if (city) {
    query['location.city'] = new RegExp(city, 'i');
  }
  
  if (manager_id) {
    query.manager_id = manager_id;
  }

  if (search) {
    query.$text = { $search: search };
  }

  // Approval status filter
  // If user is admin, they can see all statuses or filter by approval_status
  // If user is manager, they can see their own hostels regardless of status
  // If user is student or public, only show approved hostels
  if (approval_status) {
    query.approval_status = approval_status;
  } else if (req.user) {
    // Authenticated user
    if (req.user.role === 'admin') {
      // Admin can see all hostels (including those without approval_status field)
      // No filter needed - will show all hostels
    } else if (req.user.role === 'manager' && manager_id && manager_id === req.user.id) {
      // Manager viewing their own hostels - show all statuses
      // No filter needed
    } else {
      // Student or other users - only show approved hostels
      // Also exclude hostels without approval_status (treat as pending)
      query.approval_status = 'approved';
    }
  } else {
    // Public/unauthenticated - only show approved hostels
    // Also exclude hostels without approval_status (treat as pending)
    query.approval_status = 'approved';
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'manager_id', select: 'name email contact' },
      { path: 'amenities', select: 'name icon description' },
      { path: 'approved_by', select: 'name email' }
    ]
  };

  const hostels = await Hostel.paginate(query, options);

  res.json({
    success: true,
    data: hostels
  });
});

// @desc    Get single hostel
// @route   GET /api/hostels/:id
// @access  Public
export const getHostel = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id)
    .populate('manager_id', 'name email contact')
    .populate({
      path: 'amenities',
      select: 'name icon description'
    })
    .populate('approved_by', 'name email');

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check if user can view this hostel
  // Students can only view approved hostels unless they're the manager
  if (req.user && req.user.role === 'student' && hostel.approval_status !== 'approved') {
    // Check if user is the manager
    if (hostel.manager_id._id.toString() !== req.user.id) {
      res.status(403);
      throw new Error('This hostel is not yet approved for public viewing');
    }
  } else if (!req.user && hostel.approval_status !== 'approved') {
    res.status(403);
    throw new Error('This hostel is not yet approved for public viewing');
  }

  // Get available rooms count
  const availableRooms = await Room.countDocuments({
    hostel_id: hostel._id,
    is_available: true
  });

  res.json({
    success: true,
    data: {
      ...hostel.toObject(),
      available_rooms: availableRooms
    }
  });
});

// @desc    Create new hostel
// @route   POST /api/hostels
// @access  Private (Admin, Manager)
export const createHostel = asyncHandler(async (req, res) => {
  const {
    name,
    location,
    description,
    manager_id,
    totalRooms,
    associated_school,
    use_semester_pricing,
    price_per_room,
    amenities,
    images,
    rules,
    contact_info,
    payment_info
  } = req.body;

  // Check if manager exists and has manager role
  if (manager_id) {
    const manager = await User.findById(manager_id);
    if (!manager || manager.role !== 'manager') {
      res.status(400);
      throw new Error('Invalid manager ID or user is not a manager');
    }
  }

  const hostel = await Hostel.create({
    name,
    location,
    description,
    manager_id: manager_id || req.user.id,
    totalRooms,
    associated_school,
    use_semester_pricing: use_semester_pricing || false,
    price_per_room,
    amenities,
    images,
    rules,
    contact_info,
    payment_info
  });

  const populatedHostel = await Hostel.findById(hostel._id)
    .populate('manager_id', 'name email contact');

  res.status(201).json({
    success: true,
    message: 'Hostel created successfully',
    data: populatedHostel
  });
});

// @desc    Update hostel
// @route   PUT /api/hostels/:id
// @access  Private (Admin, Manager - own hostel)
export const updateHostel = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this hostel');
  }

  const updatedHostel = await Hostel.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('manager_id', 'name email contact');

  res.json({
    success: true,
    message: 'Hostel updated successfully',
    data: updatedHostel
  });
});

// @desc    Upload hostel images
// @route   POST /api/hostels/:id/images
// @access  Private (Admin, Manager - own hostel)
export const uploadHostelImages = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to upload images for this hostel');
  }

  if (!req.files || req.files.length === 0) {
    res.status(400);
    throw new Error('No images uploaded');
  }

  // Process uploaded files
  const baseUrl = req.protocol + '://' + req.get('host');
  const uploadedImages = req.files.map((file, index) => {
    // Create full URL path
    const imageUrl = `${baseUrl}/uploads/images/${file.filename}`;
    return {
      url: imageUrl,
      alt_text: `${hostel.name} - Image ${index + 1}`,
      is_primary: index === 0 && (!hostel.images || hostel.images.length === 0)
    };
  });

  // Add new images to existing images array
  const existingImages = hostel.images || [];
  const updatedImages = [...existingImages, ...uploadedImages];

  // Update hostel with new images
  hostel.images = updatedImages;
  await hostel.save();

  res.json({
    success: true,
    message: 'Images uploaded successfully',
    data: {
      images: uploadedImages,
      totalImages: updatedImages.length
    }
  });
});

// @desc    Delete hostel
// @route   DELETE /api/hostels/:id
// @access  Private (Admin, Manager - own hostel)
export const deleteHostel = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization - only admin or the hostel owner can delete
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this hostel');
  }

  // Soft delete without triggering validators on potentially legacy/invalid docs
  await Hostel.findByIdAndUpdate(
    req.params.id,
    { $set: { is_active: false } },
    { new: true, runValidators: false }
  );

  res.json({
    success: true,
    message: 'Hostel deleted successfully'
  });
});

// @desc    Get hostel statistics
// @route   GET /api/hostels/:id/stats
// @access  Private (Admin, Manager - own hostel)
export const getHostelStats = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check authorization
  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to view this hostel\'s statistics');
  }

  const [
    totalRooms,
    occupiedRooms,
    availableRooms,
    totalStudents,
    pendingBookings,
    activeIssues
  ] = await Promise.all([
    Room.countDocuments({ hostel_id: hostel._id }),
    Room.countDocuments({ hostel_id: hostel._id, available_slots: 0 }),
    Room.countDocuments({ hostel_id: hostel._id, is_available: true }),
    User.countDocuments({ hostel_id: hostel._id, role: 'student' }),
    // Add booking and issue counts when those models are implemented
    0, // pendingBookings
    0  // activeIssues
  ]);

  const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;

  res.json({
    success: true,
    data: {
      hostel_id: hostel._id,
      hostel_name: hostel.name,
      total_rooms: totalRooms,
      occupied_rooms: occupiedRooms,
      available_rooms: availableRooms,
      total_students: totalStudents,
      occupancy_rate: Math.round(occupancyRate * 100) / 100,
      pending_bookings: pendingBookings,
      active_issues: activeIssues
    }
  });
});

// @desc    Get nearby hostels
// @route   GET /api/hostels/nearby
// @access  Public
export const getNearbyHostels = asyncHandler(async (req, res) => {
  const { latitude, longitude, radius = 10 } = req.query;

  if (!latitude || !longitude) {
    res.status(400);
    throw new Error('Latitude and longitude are required');
  }

  const hostels = await Hostel.find({
    is_active: true,
    approval_status: 'approved', // Only show approved hostels to students
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)]
        },
        $maxDistance: parseInt(radius) * 1000 // Convert km to meters
      }
    }
  })
    .populate('manager_id', 'name email contact')
    .limit(20);

  res.json({
    success: true,
    data: hostels
  });
});

// @desc    Create hostel with 3D structure (blocks, floors, rooms)
// @route   POST /api/hostels/with-structure
// @access  Private (Admin, Manager)
export const createHostelWithStructure = asyncHandler(async (req, res) => {
  const {
    name,
    location,
    description,
    manager_id,
    associated_school,
    use_semester_pricing,
    price_per_room,
    amenities,
    images,
    rules,
    contact_info,
    payment_info,
    structure // { blocks: [{ name, floors: [{ number, roomsCount }] }] }
  } = req.body;

  // Check if manager exists and has manager role
  if (manager_id) {
    const manager = await User.findById(manager_id);
    if (!manager || manager.role !== 'manager') {
      res.status(400);
      throw new Error('Invalid manager ID or user is not a manager');
    }
  }

  // Calculate total rooms
  let totalRooms = 0;
  structure.blocks.forEach(block => {
    block.floors.forEach(floor => {
      totalRooms += floor.roomsCount || 0;
    });
  });

  // Create hostel
  const hostel = await Hostel.create({
    name,
    location,
    description,
    manager_id: manager_id || req.user.id,
    totalRooms,
    associated_school,
    use_semester_pricing: use_semester_pricing || false,
    price_per_room,
    amenities,
    images,
    rules,
    contact_info,
    payment_info
  });

  // Generate rooms for each block/floor
  const createdRooms = [];
  let globalRoomCounter = 1;

  for (const block of structure.blocks) {
    for (const floorConfig of block.floors) {
      const floorNumber = floorConfig.number;
      const roomsCount = floorConfig.roomsCount || 10; // Default 10 rooms per floor
      
      // Determine capacity and type
      const capacity = floorConfig.capacity || 2;
      let roomType = 'double';
      if (capacity === 1) roomType = 'single';
      else if (capacity === 3) roomType = 'triple';
      else if (capacity === 4) roomType = 'quad';
      else if (capacity > 4) roomType = 'dormitory';

      for (let i = 1; i <= roomsCount; i++) {
        // Generate room number: BlockFloorRoom (e.g., A101, B205)
        const roomNumber = `${block.name}${floorNumber}${String(i).padStart(2, '0')}`;
        
        const room = {
          hostel_id: hostel._id,
          room_number: roomNumber,
          block: block.name,
          floor: floorNumber,
          type: roomType,
          capacity: capacity,
          gender: floorConfig.gender || 'mixed',
          price: {
            semester: price_per_room?.semester || 0,
            yearly: price_per_room?.yearly || 0
          },
          available_slots: capacity,
          is_available: true,
          status: 'available',
          maintenance_status: 'good'
        };

        createdRooms.push(room);
        globalRoomCounter++;
      }
    }
  }

  // Bulk insert rooms
  const rooms = await Room.insertMany(createdRooms);

  const populatedHostel = await Hostel.findById(hostel._id)
    .populate('manager_id', 'name email contact');

  res.status(201).json({
    success: true,
    message: `Hostel created successfully with ${rooms.length} rooms`,
    data: {
      hostel: populatedHostel,
      rooms_count: rooms.length,
      structure: {
        blocks: structure.blocks.map(block => ({
          name: block.name,
          floors_count: block.floors.length
        }))
      }
    }
  });
});

// @desc    Get hostel structure for 3D visualization
// @route   GET /api/hostels/:id/structure
// @access  Public (or Private based on needs)
export const getHostelStructure = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.id).select('name location manager_id');

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Get all rooms for this hostel
  const rooms = await Room.find({ hostel_id: hostel._id })
    .populate('occupants', 'name email profile_image')
    .sort({ block: 1, floor: 1, room_number: 1 });

  // Organize rooms by blocks and floors
  const blocksMap = {};

  rooms.forEach(room => {
    const blockName = room.block || 'Main';
    
    if (!blocksMap[blockName]) {
      blocksMap[blockName] = {
        name: blockName,
        floors: {}
      };
    }

    const floorNum = room.floor;
    if (!blocksMap[blockName].floors[floorNum]) {
      blocksMap[blockName].floors[floorNum] = {
        number: floorNum,
        rooms: []
      };
    }

    // Determine status
    let status = 'available';
    if (room.occupants.length >= room.capacity) {
      status = 'booked';
    } else if (room.maintenance_status !== 'good') {
      status = 'maintenance';
    } else if (room.occupants.length > 0) {
      status = 'partially_booked';
    }

    blocksMap[blockName].floors[floorNum].rooms.push({
      _id: room._id,
      room_number: room.room_number,
      type: room.type,
      capacity: room.capacity,
      gender: room.gender,
      occupants_count: room.occupants.length,
      available_slots: room.available_slots,
      is_available: room.is_available,
      status: status,
      price: room.price
    });
  });

  // Convert to array format
  const blocks = Object.values(blocksMap).map(block => ({
    name: block.name,
    floors: Object.values(block.floors).sort((a, b) => a.number - b.number)
  }));

  res.json({
    success: true,
    data: {
      name: hostel.name,
      hostel_id: hostel._id,
      blocks: blocks
    }
  });
});

// @desc    Approve hostel
// @route   PUT /api/hostels/:id/approve
// @access  Private (Admin only)
export const approveHostel = asyncHandler(async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can approve hostels');
  }

  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  hostel.approval_status = 'approved';
  hostel.approved_by = req.user.id;
  hostel.approved_at = new Date();
  hostel.rejection_reason = null; // Clear any previous rejection reason

  await hostel.save();

  const populatedHostel = await Hostel.findById(hostel._id)
    .populate('manager_id', 'name email contact')
    .populate('approved_by', 'name email');

  res.json({
    success: true,
    message: 'Hostel approved successfully',
    data: populatedHostel
  });
});

// @desc    Reject hostel
// @route   PUT /api/hostels/:id/reject
// @access  Private (Admin only)
export const rejectHostel = asyncHandler(async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can reject hostels');
  }

  const { rejection_reason } = req.body;

  if (!rejection_reason || rejection_reason.trim().length === 0) {
    res.status(400);
    throw new Error('Rejection reason is required');
  }

  const hostel = await Hostel.findById(req.params.id);

  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  hostel.approval_status = 'rejected';
  hostel.approved_by = req.user.id;
  hostel.approved_at = new Date();
  hostel.rejection_reason = rejection_reason.trim();

  await hostel.save();

  const populatedHostel = await Hostel.findById(hostel._id)
    .populate('manager_id', 'name email contact')
    .populate('approved_by', 'name email');

  res.json({
    success: true,
    message: 'Hostel rejected successfully',
    data: populatedHostel
  });
});

// @desc    Get pending hostels for approval
// @route   GET /api/hostels/pending
// @access  Private (Admin only)
export const getPendingHostels = asyncHandler(async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can view pending hostels');
  }

  const { page = 1, limit = 10 } = req.query;

  const query = {
    is_active: true,
    approval_status: 'pending'
  };

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'manager_id', select: 'name email contact' },
      { path: 'amenities', select: 'name icon description' }
    ]
  };

  const hostels = await Hostel.paginate(query, options);

  res.json({
    success: true,
    data: hostels
  });
});
