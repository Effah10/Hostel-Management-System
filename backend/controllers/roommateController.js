import asyncHandler from 'express-async-handler';
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import User from '../models/User.js';

// @desc    Get roommates for a specific room
// @route   GET /api/v1/hostels/:hostelId/rooms/:roomId/roommates
// @access  Private (Student/Manager)
export const getRoommates = asyncHandler(async (req, res) => {
  const { hostelId, roomId } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Verify room exists and belongs to hostel
  const room = await Room.findOne({ _id: roomId, hostel_id: hostelId })
    .populate('occupants', 'name email contact profile_image shareContact contactVisibility role');

  if (!room) {
    res.status(404);
    throw new Error('Room not found in this hostel');
  }

  // Check if user is a manager of this hostel
  const isManager = userRole === 'manager' || userRole === 'admin';
  
  if (isManager) {
    // Verify manager is assigned to this hostel
    if (userRole === 'manager') {
      const managerUser = await User.findById(userId);
      if (!managerUser.hostel_id || managerUser.hostel_id.toString() !== hostelId) {
        res.status(403);
        throw new Error('You are not the manager of this hostel');
      }
    }

    // Managers see full details for all occupants
    const roommates = room.occupants.map(occupant => ({
      _id: occupant._id,
      name: occupant.name,
      email: occupant.email,
      phone: occupant.contact?.phone || null,
      address: occupant.contact?.address || null,
      profile_image: occupant.profile_image,
      shareContact: occupant.shareContact,
      contactVisibility: occupant.contactVisibility,
      role: occupant.role,
      isManager: true // Indicate this is manager view
    }));

    return res.status(200).json({
      success: true,
      message: 'Roommates retrieved (Manager view - full details)',
      data: {
        room: {
          _id: room._id,
          room_number: room.room_number,
          type: room.type,
          capacity: room.capacity
        },
        roommates: roommates
      }
    });
  }

  // For students: verify they are an occupant of this room
  const isOccupant = room.occupants.some(occupant => occupant._id.toString() === userId);

  if (!isOccupant) {
    res.status(403);
    throw new Error('Access denied. You are not a resident of this room.');
  }

  // Students see privacy-filtered details
  const roommates = room.occupants.map(occupant => {
    const isCurrentUser = occupant._id.toString() === userId;
    
    // Always include basic info
    const roommateData = {
      _id: occupant._id,
      name: occupant.name,
      profile_image: occupant.profile_image,
      isCurrentUser: isCurrentUser,
      shareContact: occupant.shareContact,
      canViewContact: occupant.shareContact || isCurrentUser
    };

    // Include contact details based on privacy settings
    if (occupant.shareContact || isCurrentUser) {
      roommateData.email = occupant.email;
      roommateData.phone = occupant.contact?.phone || null;
    } else {
      roommateData.email = null;
      roommateData.phone = null;
      roommateData.privacyNote = 'Contact details hidden by user preference';
    }

    return roommateData;
  });

  res.status(200).json({
    success: true,
    message: 'Roommates retrieved successfully',
    data: {
      room: {
        _id: room._id,
        room_number: room.room_number,
        type: room.type,
        capacity: room.capacity
      },
      roommates: roommates,
      privacyNotice: 'Only roommates who have opted to share their contact information will have their details visible.'
    }
  });
});

// @desc    Toggle user's share contact preference
// @route   PATCH /api/v1/users/:userId/share-contact
// @access  Private (User themselves or Admin)
export const toggleShareContact = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { shareContact } = req.body;
  const requesterId = req.user.id;
  const requesterRole = req.user.role;

  // Users can only update their own settings, unless admin
  if (userId !== requesterId && requesterRole !== 'admin') {
    res.status(403);
    throw new Error('You can only update your own privacy settings');
  }

  // Validate shareContact is boolean
  if (typeof shareContact !== 'boolean') {
    res.status(400);
    throw new Error('shareContact must be true or false');
  }

  const user = await User.findById(userId);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Update share contact preference
  const previousSetting = user.shareContact;
  user.shareContact = shareContact;
  await user.save();

  // Log the change
  console.log(`User ${user.name} (${user.email}) ${shareContact ? 'enabled' : 'disabled'} contact sharing`);

  res.status(200).json({
    success: true,
    message: shareContact 
      ? 'Contact sharing enabled. Your roommates can now see your contact details.' 
      : 'Contact sharing disabled. Your contact details are now private.',
    data: {
      userId: user._id,
      shareContact: user.shareContact,
      previousSetting: previousSetting,
      privacyNote: shareContact 
        ? 'Your email and phone number will be visible to your roommates.'
        : 'Only your name and profile picture will be visible to roommates.'
    }
  });
});

// @desc    Get current user's share contact status
// @route   GET /api/v1/users/me/privacy
// @access  Private
export const getMyPrivacySettings = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const user = await User.findById(userId).select('shareContact contactVisibility');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.status(200).json({
    success: true,
    data: {
      shareContact: user.shareContact,
      contactVisibility: user.contactVisibility
    }
  });
});

// @desc    Get my roommates (shortcut endpoint)
// @route   GET /api/v1/users/me/roommates
// @access  Private (Student)
export const getMyRoommates = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Find user's booking to get their room
  const booking = await Booking.findOne({
    student_id: userId,
    status: { $in: ['confirmed', 'approved'] },
    payment_status: 'confirmed'
  }).populate('room_id hostel_id');

  if (!booking || !booking.room_id) {
    res.status(404);
    throw new Error('You do not have a confirmed room booking');
  }

  const room = await Room.findById(booking.room_id._id)
    .populate('occupants', 'name email contact profile_image shareContact');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Filter roommates with privacy
  const roommates = room.occupants
    .filter(occupant => occupant._id.toString() !== userId) // Exclude self
    .map(occupant => {
      const roommateData = {
        _id: occupant._id,
        name: occupant.name,
        profile_image: occupant.profile_image,
        shareContact: occupant.shareContact
      };

      if (occupant.shareContact) {
        roommateData.email = occupant.email;
        roommateData.phone = occupant.contact?.phone || null;
      }

      return roommateData;
    });

  res.status(200).json({
    success: true,
    data: {
      hostel: {
        _id: booking.hostel_id._id,
        name: booking.hostel_id.name
      },
      room: {
        _id: room._id,
        room_number: room.room_number,
        type: room.type
      },
      roommates: roommates,
      totalRoommates: roommates.length
    }
  });
});

export default {
  getRoommates,
  toggleShareContact,
  getMyPrivacySettings,
  getMyRoommates
};


