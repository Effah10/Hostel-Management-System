import asyncHandler from 'express-async-handler';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import Room from '../models/Room.js';

// @desc    Get all members (residents) of a hostel
// @route   GET /api/v1/hostels/:hostelId/members
// @access  Private (Student/Manager)
export const getHostelMembers = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { search, room_id, page = 1, limit = 50 } = req.query;
  const userRole = req.user.role;

  // Build query for approved bookings
  const query = {
    hostel_id: hostelId,
    status: 'approved',
    payment_status: 'confirmed'
  };

  // Filter by room if provided
  if (room_id) {
    query.room_id = room_id;
  }

  // Get all bookings
  const bookings = await Booking.find(query)
    .populate('student_id', 'name email contact profile_image')
    .populate('room_id', 'room_number room_type')
    .sort({ createdAt: -1 });

  // Filter by search term if provided
  let members = bookings.map(booking => {
    if (!booking.student_id) return null;

    return {
      _id: booking.student_id._id,
      name: booking.student_id.name,
      email: userRole === 'manager' || userRole === 'admin' ? booking.student_id.email : null,
      contact: userRole === 'manager' || userRole === 'admin' ? booking.student_id.contact : null,
      profile_image: booking.student_id.profile_image,
      room_number: booking.room_id?.room_number,
      room_type: booking.room_id?.room_type,
      room_id: booking.room_id?._id,
      booking_date: booking.createdAt,
      check_in_date: booking.check_in,
      check_out_date: booking.check_out
    };
  }).filter(Boolean); // Remove null entries

  // Apply search filter
  if (search) {
    const searchLower = search.toLowerCase();
    members = members.filter(member => 
      member.name.toLowerCase().includes(searchLower) ||
      member.room_number?.toLowerCase().includes(searchLower)
    );
  }

  // Manual pagination
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  const paginatedMembers = members.slice(startIndex, endIndex);

  res.status(200).json({
    success: true,
    data: {
      docs: paginatedMembers,
      totalDocs: members.length,
      limit: parseInt(limit),
      page: parseInt(page),
      totalPages: Math.ceil(members.length / limit),
      hasNextPage: endIndex < members.length,
      hasPrevPage: page > 1
    }
  });
});

// @desc    Get member details
// @route   GET /api/v1/hostels/:hostelId/members/:userId
// @access  Private (Student/Manager)
export const getMemberDetails = asyncHandler(async (req, res) => {
  const { hostelId, userId } = req.params;
  const userRole = req.user.role;

  // Find the booking
  const booking = await Booking.findOne({
    hostel_id: hostelId,
    student_id: userId,
    status: 'approved',
    payment_status: 'confirmed'
  })
    .populate('student_id')
    .populate('room_id');

  if (!booking) {
    res.status(404);
    throw new Error('Member not found in this hostel');
  }

  const member = {
    _id: booking.student_id._id,
    name: booking.student_id.name,
    email: userRole === 'manager' || userRole === 'admin' ? booking.student_id.email : null,
    contact: userRole === 'manager' || userRole === 'admin' ? booking.student_id.contact : null,
    profile_image: booking.student_id.profile_image,
    room_number: booking.room_id?.room_number,
    room_type: booking.room_id?.room_type,
    room_id: booking.room_id?._id,
    booking_date: booking.createdAt,
    check_in_date: booking.check_in,
    check_out_date: booking.check_out,
    booking_status: booking.status,
    payment_status: booking.payment_status
  };

  res.status(200).json({
    success: true,
    data: member
  });
});

// @desc    Get hostel statistics
// @route   GET /api/v1/hostels/:hostelId/members/stats
// @access  Private (Manager)
export const getHostelStats = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;

  // Get total approved residents
  const totalResidents = await Booking.countDocuments({
    hostel_id: hostelId,
    status: 'approved',
    payment_status: 'confirmed'
  });

  // Get total rooms
  const rooms = await Room.find({ hostel_id: hostelId });
  const totalRooms = rooms.length;
  const totalCapacity = rooms.reduce((sum, room) => sum + room.capacity, 0);
  const occupiedSlots = rooms.reduce((sum, room) => sum + (room.capacity - room.available_slots), 0);
  const occupancyRate = totalCapacity > 0 ? ((occupiedSlots / totalCapacity) * 100).toFixed(2) : 0;

  res.status(200).json({
    success: true,
    data: {
      total_residents: totalResidents,
      total_rooms: totalRooms,
      total_capacity: totalCapacity,
      occupied_slots: occupiedSlots,
      available_slots: totalCapacity - occupiedSlots,
      occupancy_rate: occupancyRate
    }
  });
});

export default {
  getHostelMembers,
  getMemberDetails,
  getHostelStats
};

