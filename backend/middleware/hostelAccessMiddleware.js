import asyncHandler from 'express-async-handler';
import Booking from '../models/Booking.js';
import Hostel from '../models/Hostel.js';
import User from '../models/User.js';

/**
 * Middleware to verify that a user has access to a specific hostel
 * Students must have an approved booking for the hostel
 * Managers must be the manager of the hostel
 * Admins have access to all hostels
 */
export const verifyHostelAccess = asyncHandler(async (req, res, next) => {
  const { hostelId } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Verify hostel exists
  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Admin has access to all hostels
  if (userRole === 'admin') {
    req.hostel = hostel;
    return next();
  }

  // Manager must be the manager of this hostel
  if (userRole === 'manager') {
    const user = await User.findById(userId);
    if (user.hostel_id && user.hostel_id.toString() === hostelId) {
      req.hostel = hostel;
      return next();
    } else {
      res.status(403);
      throw new Error('Access denied. You are not the manager of this hostel.');
    }
  }

  // Student must have an approved booking for this hostel
  if (userRole === 'student') {
    const booking = await Booking.findOne({
      student_id: userId,
      hostel_id: hostelId,
      status: 'approved',
      payment_status: 'confirmed'
    });

    if (!booking) {
      res.status(403);
      throw new Error('Access denied. You are not a resident of this hostel.');
    }

    req.hostel = hostel;
    req.booking = booking;
    return next();
  }

  // Default deny
  res.status(403);
  throw new Error('Access denied');
});

/**
 * Middleware to verify manager-only access to hostel
 */
export const verifyHostelManager = asyncHandler(async (req, res, next) => {
  const { hostelId } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Admin has manager-level access to all hostels
  if (userRole === 'admin') {
    return next();
  }

  // Must be a manager
  if (userRole !== 'manager') {
    res.status(403);
    throw new Error('Permission denied. Manager access required.');
  }

  // Verify this manager is assigned to this hostel
  const user = await User.findById(userId);
  if (!user.hostel_id || user.hostel_id.toString() !== hostelId) {
    res.status(403);
    throw new Error('Permission denied. You are not the manager of this hostel.');
  }

  next();
});

/**
 * Middleware to get all residents of a hostel
 * Useful for getting list of members
 */
export const getHostelResidents = asyncHandler(async (hostelId) => {
  const bookings = await Booking.find({
    hostel_id: hostelId,
    status: 'approved',
    payment_status: 'confirmed'
  }).populate('student_id', 'name email contact profile_image');

  return bookings.map(booking => ({
    ...booking.student_id._doc,
    room_id: booking.room_id,
    booking_date: booking.createdAt
  }));
});

export default {
  verifyHostelAccess,
  verifyHostelManager,
  getHostelResidents
};

