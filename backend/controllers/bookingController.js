import asyncHandler from 'express-async-handler';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import Hostel from '../models/Hostel.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import { generateBookingReceipt, saveReceiptToFile } from '../utils/pdfReceiptGenerator.js';
import { sendBookingReceiptEmail } from '../utils/emailService.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Private (Student)
export const createBooking = asyncHandler(async (req, res) => {
  const {
    hostel_id,
    room_id,
    booking_dates,
    special_requests,
    documents,
    full_name,
    phone,
    gender
  } = req.body;

  // Check if room exists and is available
  const room = await Room.findById(room_id).populate('hostel_id');
  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  if (!room.is_available || room.available_slots <= 0) {
    res.status(400);
    throw new Error('Room is not available');
  }

  // Get student
  const student = await User.findById(req.user.id);
  
  // Validate and update name if provided
  if (full_name) {
    const trimmedName = full_name.trim();
    if (trimmedName.length < 2) {
      res.status(400);
      throw new Error('Full name must be at least 2 characters long');
    }
    
    // Check name uniqueness (case-insensitive)
    const existingUserWithName = await User.findOne({
      name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
      _id: { $ne: req.user.id }
    });
    
    if (existingUserWithName) {
      res.status(400);
      throw new Error('This name is already registered. Please use a different name or contact support if this is your name.');
    }
    
    // Update student name if different
    if (student.name !== trimmedName) {
      student.name = trimmedName;
    }
  } else if (!student.name || student.name.trim().length < 2) {
    res.status(400);
    throw new Error('Full name is required for booking. Please provide your full name.');
  }

  // Validate and update phone if provided
  if (phone) {
    // Normalize phone number - remove spaces, dashes, parentheses
    let normalizedPhone = phone.trim().replace(/[\s\-\(\)]/g, '');
    
    // Handle Ghana phone numbers (convert 0 to +233)
    if (normalizedPhone.startsWith('0') && normalizedPhone.length === 10) {
      normalizedPhone = '+233' + normalizedPhone.substring(1);
    } else if (!normalizedPhone.startsWith('+') && normalizedPhone.length === 9) {
      // If it's 9 digits without +, assume it's Ghana number
      normalizedPhone = '+233' + normalizedPhone;
    }
    
    if (normalizedPhone.length < 10) {
      res.status(400);
      throw new Error('Phone number must be at least 10 digits long');
    }
    
    // Check phone uniqueness - try multiple formats
    const phoneVariants = [
      normalizedPhone,
      normalizedPhone.replace(/^\+233/, '0'),
      normalizedPhone.startsWith('0') ? '+233' + normalizedPhone.substring(1) : normalizedPhone
    ];
    
    // Check if any variant exists
    const existingUserWithPhone = await User.findOne({
      $or: [
        { 'contact.phone': normalizedPhone },
        { 'contact.phone': phoneVariants[1] },
        { 'contact.phone': phoneVariants[2] }
      ],
      _id: { $ne: req.user.id }
    });
    
    if (existingUserWithPhone) {
      res.status(400);
      throw new Error('This phone number is already registered. Please use a different number or contact support.');
    }
    
    // Update student phone if different
    if (!student.contact) {
      student.contact = {};
    }
    if (student.contact.phone !== normalizedPhone) {
      student.contact.phone = normalizedPhone;
    }
  } else if (!student.contact?.phone || student.contact.phone.trim().length < 10) {
    res.status(400);
    throw new Error('Phone number is required for booking. Please provide your phone number.');
  }

  // Validate and update gender if provided
  if (gender) {
    const normalizedGender = gender.trim().toLowerCase();
    if (normalizedGender !== 'male' && normalizedGender !== 'female') {
      res.status(400);
      throw new Error('Gender must be either "male" or "female"');
    }
    
    // Update student gender if different
    if (student.gender !== normalizedGender) {
      student.gender = normalizedGender;
    }
  }

  // Save updated student information
  await student.save();

  const studentGender = student.gender?.toLowerCase();
  
  if (!studentGender) {
    res.status(400);
    throw new Error('Student gender is required. Please provide your gender in the booking form.');
  }

  // Check existing occupants' genders to ensure gender consistency
  if (room.occupants.length > 0) {
    const occupants = await User.find({ _id: { $in: room.occupants } });
    const occupantGenders = occupants.map(o => o.gender?.toLowerCase()).filter(Boolean);
    
    if (occupantGenders.length > 0) {
      const uniqueGenders = [...new Set(occupantGenders)];
      
      // If room already has occupants of one gender, new bookings must match that gender
      if (uniqueGenders.length === 1) {
        if (uniqueGenders[0] !== studentGender) {
          res.status(400);
          throw new Error(`This room already has ${uniqueGenders[0]} occupants. Only ${uniqueGenders[0]} students can book the remaining slots.`);
        }
      } else if (uniqueGenders.length > 1) {
        // This shouldn't happen, but handle it just in case
        res.status(400);
        throw new Error('Room has mixed gender occupants. This is not allowed.');
      }
    }
  }

  // If room is gender-specific (not mixed), validate against room gender
  if (room.gender && room.gender !== 'mixed') {
    if (studentGender !== room.gender) {
      res.status(400);
      throw new Error(`This room is restricted to ${room.gender === 'male' ? 'male' : 'female'} students only. Please select an eligible room.`);
    }
  }

  if (room.hostel_id._id.toString() !== hostel_id) {
    res.status(400);
    throw new Error('Room does not belong to the specified hostel');
  }

  // Check if user already has a pending or approved booking
  const existingBooking = await Booking.findOne({
    student_id: req.user.id,
    status: { $in: ['pending', 'approved'] }
  });

  if (existingBooking) {
    res.status(400);
    throw new Error('You already have an active booking');
  }

  // Get hostel to check pricing model and approval status
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check if hostel is approved (students can only book approved hostels)
  if (hostel.approval_status !== 'approved') {
    res.status(403);
    throw new Error('This hostel is not yet approved for bookings. Please check back later.');
  }

  // Calculate pricing based on hostel's pricing model
  // Price is stored per room (not per person), so use it directly
  const rate = hostel.use_semester_pricing 
    ? (room.price.semester || 0)
    : (room.price.yearly || 0);
  const duration = booking_dates.duration_semesters;
  const totalAmount = rate * duration;

  // Generate unique reference code: HUB-<HostelInitials>-<RoomNumber>-<6-digit-random>
  const hostelInitials = hostel.name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .substring(0, 2) || 'HX';
  const roomNumber = room.room_number.replace(/\D/g, '').substring(0, 2) || '00';
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  const referenceCode = `HUB-${hostelInitials}-${roomNumber}-${randomDigits}`;

  // Set expiration to 48 hours from now
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 48);

  // Mark room as reserved
  room.status = 'reserved';
  room.reservedBy = req.user.id;
  room.reservedUntil = expiresAt;
  await room.save();

  const booking = await Booking.create({
    student_id: req.user.id,
    hostel_id,
    room_id,
    booking_dates,
    reference_code: referenceCode,
    status: 'pending',
    expiresAt: expiresAt,
    booking_expiry: expiresAt,
    pricing: {
      semester_rate: hostel.use_semester_pricing ? rate : 0,
      yearly_rate: hostel.use_semester_pricing ? 0 : rate,
      total_amount: totalAmount,
      security_deposit: 0
    },
    payment_details: {
      due_date: expiresAt
    },
    payment: {
      method: 'manual',
      status: 'unpaid'
    },
    special_requests,
    documents
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info')
    .populate('room_id', 'room_number type price');

  res.status(201).json({
    success: true,
    message: 'Booking created successfully',
    data: populatedBooking
  });
});

// @desc    Get all bookings
// @route   GET /api/bookings
// @access  Private
export const getBookings = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    status, 
    student_id,
    hostel_id,
    room_id
  } = req.query;

  const query = {};

  // Add filters based on user role
  if (req.user.role === 'student') {
    query.student_id = req.user.id;
  } else if (req.user.role === 'manager') {
    // Manager can only see bookings for hostels they manage
    // Find all hostels managed by this manager
    const hostels = await Hostel.find({ manager_id: req.user.id }).select('_id');
    const hostelIds = hostels.map(h => h._id);
    
    if (hostelIds.length > 0) {
      query.hostel_id = { $in: hostelIds };
    } else {
      // If manager has no hostels, return empty result
      query.hostel_id = { $in: [] };
    }
  }
  // Admin can see all bookings

  if (status) query.status = status;
  if (student_id && req.user.role !== 'student') query.student_id = student_id;
  if (hostel_id && req.user.role !== 'manager') query.hostel_id = hostel_id;
  if (room_id) query.room_id = room_id;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'student_id', select: 'name email contact gender' },
      { path: 'hostel_id', select: 'name location' },
      { path: 'room_id', select: 'room_number type gender capacity available_slots' },
      { path: 'approved_by', select: 'name email' }
    ]
  };

  const bookings = await Booking.paginate(query, options);

  res.json({
    success: true,
    data: bookings
  });
});

// @desc    Get single booking
// @route   GET /api/bookings/:id
// @access  Private
export const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info')
    .populate('room_id', 'room_number type price amenities')
    .populate('approved_by', 'name email');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check authorization
  if (req.user.role === 'student' && booking.student_id._id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to view this booking');
  }

  if (req.user.role === 'manager' && booking.hostel_id._id.toString() !== req.user.hostel_id?.toString()) {
    res.status(403);
    throw new Error('Not authorized to view this booking');
  }

  res.json({
    success: true,
    data: booking
  });
});

// @desc    Update booking status
// @route   PUT /api/bookings/:id/status
// @access  Private (Manager, Admin)
export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status, rejection_reason, cancellation_reason } = req.body;

  const booking = await Booking.findById(req.params.id)
    .populate('room_id')
    .populate('hostel_id');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check authorization
  if (req.user.role === 'manager' && booking.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this booking');
  }

  const oldStatus = booking.status;
  booking.status = status;

  if (status === 'approved') {
    booking.approved_by = req.user.id;
    booking.approval_date = new Date();
    
    // Add student to room occupants
    const room = await Room.findById(booking.room_id._id);
    if (!room.occupants.includes(booking.student_id)) {
      room.occupants.push(booking.student_id);
      // Clear reservation since booking is being approved
      room.reservedBy = null;
      room.reservedUntil = null;
      // Room model's pre-save hook will update available_slots and status automatically
      await room.save();
    }

    // Update student's hostel and room
    await User.findByIdAndUpdate(booking.student_id, {
      hostel_id: booking.hostel_id,
      room_id: booking.room_id
    });

  } else if (status === 'rejected') {
    booking.rejection_reason = rejection_reason;
  } else if (status === 'cancelled') {
    booking.cancellation_reason = cancellation_reason;
    booking.cancellation_date = new Date();
    
    // Remove student from room occupants
    const room = await Room.findById(booking.room_id._id);
    room.occupants = room.occupants.filter(id => id.toString() !== booking.student_id.toString());
    await room.save();

    // Clear student's hostel and room
    await User.findByIdAndUpdate(booking.student_id, {
      hostel_id: null,
      room_id: null
    });
  }

  await booking.save();

  const updatedBooking = await Booking.findById(booking._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type')
    .populate('approved_by', 'name email');

  res.json({
    success: true,
    message: `Booking ${status} successfully`,
    data: updatedBooking
  });
});

// @desc    Cancel booking
// @route   PUT /api/bookings/:id/cancel
// @access  Private (Student - own booking)
export const cancelBooking = asyncHandler(async (req, res) => {
  const { cancellation_reason } = req.body;

  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check authorization
  if (booking.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to cancel this booking');
  }

  // Check if booking can be cancelled
  if (['cancelled', 'rejected'].includes(booking.status)) {
    res.status(400);
    throw new Error('Booking is already cancelled or rejected');
  }

  booking.status = 'cancelled';
  booking.cancellation_reason = cancellation_reason;
  booking.cancellation_date = new Date();

  await booking.save();

  res.json({
    success: true,
    message: 'Booking cancelled successfully',
    data: booking
  });
});

// @desc    Delete booking (hard delete)
// @route   DELETE /api/bookings/:id
// @access  Private (Manager, Admin)
export const deleteBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('hostel_id')
    .populate('room_id');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check authorization - only manager of the hostel or admin can delete
  if (req.user.role === 'manager' && booking.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this booking');
  }

  // If booking was approved, remove student from room occupants
  if (booking.status === 'approved' && booking.room_id) {
    const room = await Room.findById(booking.room_id._id);
    if (room && room.occupants) {
      room.occupants = room.occupants.filter(
        occupantId => occupantId.toString() !== booking.student_id.toString()
      );
      await room.save();
    }

    // Clear student's hostel and room references
    await User.findByIdAndUpdate(booking.student_id, {
      $unset: { hostel_id: '', room_id: '' }
    });
  }

  // Delete the booking
  await Booking.findByIdAndDelete(req.params.id);

  res.json({
    success: true,
    message: 'Booking deleted successfully'
  });
});

// @desc    Get booking statistics
// @route   GET /api/bookings/stats
// @access  Private (Admin, Manager)
export const getBookingStats = asyncHandler(async (req, res) => {
  const { hostel_id } = req.query;
  const query = {};

  if (hostel_id) query.hostel_id = hostel_id;
  if (req.user.role === 'manager') query.hostel_id = req.user.hostel_id;

  const [
    totalBookings,
    pendingBookings,
    approvedBookings,
    rejectedBookings,
    cancelledBookings
  ] = await Promise.all([
    Booking.countDocuments(query),
    Booking.countDocuments({ ...query, status: 'pending' }),
    Booking.countDocuments({ ...query, status: 'approved' }),
    Booking.countDocuments({ ...query, status: 'rejected' }),
    Booking.countDocuments({ ...query, status: 'cancelled' })
  ]);

  res.json({
    success: true,
    data: {
      total_bookings: totalBookings,
      pending_bookings: pendingBookings,
      approved_bookings: approvedBookings,
      rejected_bookings: rejectedBookings,
      cancelled_bookings: cancelledBookings,
      approval_rate: totalBookings > 0 ? Math.round((approvedBookings / totalBookings) * 100) : 0
    }
  });
});

// @desc    Get student's current booking
// @route   GET /api/bookings/my-booking
// @access  Private (Student)
export const getMyBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({
    student_id: req.user.id,
    status: { $in: ['pending', 'approved'] }
  })
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info images amenities manager_id')
    .populate('room_id', 'room_number type price amenities')
    .populate('approved_by', 'name email');

  // If booking exists and has a hostel with manager_id, populate the manager
  if (booking && booking.hostel_id && booking.hostel_id.manager_id) {
    const manager = await User.findById(booking.hostel_id.manager_id).select('name email contact profile_image');
    booking.hostel_id.manager = manager;
  }

  res.json({
    success: true,
    data: booking
  });
});

// @desc    Upload payment receipt
// @route   POST /api/bookings/upload-receipt
// @access  Private (Student)
export const uploadPaymentReceipt = asyncHandler(async (req, res) => {
  const { bookingId, note } = req.body;
  
  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  const booking = await Booking.findById(bookingId).populate('room_id');
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to upload receipt for this booking');
  }

  if (booking.status !== 'pending') {
    res.status(400);
    throw new Error('Can only upload receipt for pending bookings');
  }

  // Check if booking has expired
  if (booking.expiresAt && new Date() > booking.expiresAt) {
    booking.status = 'expired';
    await booking.save();
    
    // Release room reservation
    if (booking.room_id) {
      booking.room_id.status = 'available';
      booking.room_id.reservedBy = null;
      booking.room_id.reservedUntil = null;
      await booking.room_id.save();
    }
    
    res.status(400);
    throw new Error('Booking has expired. Please create a new booking.');
  }

  // File URL - multer saves to disk, so we use the path
  // In production, you might want to upload to cloud storage (S3, Cloudinary, etc.)
  // Normalize the path to use forward slashes and extract the relative path
  let receiptUrl;
  if (req.file.path) {
    // Convert backslashes to forward slashes and extract relative path
    receiptUrl = req.file.path.replace(/\\/g, '/');
    // Extract just the /uploads/receipts/filename part
    const uploadsIndex = receiptUrl.indexOf('/uploads/');
    if (uploadsIndex !== -1) {
      receiptUrl = receiptUrl.substring(uploadsIndex);
    }
  } else {
    receiptUrl = `/uploads/receipts/${req.file.filename}`;
  }

  // Update booking with receipt
  booking.receipt_file = {
    url: receiptUrl,
    filename: req.file.originalname || req.file.filename,
    uploaded_at: new Date()
  };
  booking.receipt_note = note || '';
  booking.status = 'awaiting_confirmation';
  booking.payment.status = 'pending_verification';
  booking.payment.receiptUrl = receiptUrl;
  await booking.save();

  res.json({
    success: true,
    message: 'Receipt uploaded successfully. Awaiting manager confirmation.',
    data: booking
  });
});

// @desc    Upload payment proof (legacy endpoint, kept for backward compatibility)
// @route   POST /api/bookings/upload-proof
// @access  Private (Student)
export const uploadPaymentProofLegacy = asyncHandler(async (req, res) => {
  // Use the same logic as uploadPaymentReceipt but handle the old field name
  const { bookingId } = req.body;
  const note = req.body.note || '';
  
  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  const booking = await Booking.findById(bookingId).populate('room_id');
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to upload receipt for this booking');
  }

  if (booking.status !== 'pending') {
    res.status(400);
    throw new Error('Can only upload receipt for pending bookings');
  }

  // Check if booking has expired
  if (booking.expiresAt && new Date() > booking.expiresAt) {
    booking.status = 'expired';
    await booking.save();
    
    // Release room reservation
    if (booking.room_id) {
      booking.room_id.status = 'available';
      booking.room_id.reservedBy = null;
      booking.room_id.reservedUntil = null;
      await booking.room_id.save();
    }
    
    res.status(400);
    throw new Error('Booking has expired. Please create a new booking.');
  }

  // File URL - normalize the path
  let receiptUrl;
  if (req.file.path) {
    receiptUrl = req.file.path.replace(/\\/g, '/');
    const uploadsIndex = receiptUrl.indexOf('/uploads/');
    if (uploadsIndex !== -1) {
      receiptUrl = receiptUrl.substring(uploadsIndex);
    }
  } else {
    receiptUrl = `/uploads/receipts/${req.file.filename}`;
  }

  // Update booking with receipt
  booking.receipt_file = {
    url: receiptUrl,
    filename: req.file.originalname || req.file.filename,
    uploaded_at: new Date()
  };
  booking.receipt_note = note || '';
  booking.status = 'awaiting_confirmation';
  booking.payment.status = 'pending_verification';
  booking.payment.receiptUrl = receiptUrl;
  await booking.save();

  res.json({
    success: true,
    message: 'Receipt uploaded successfully. Awaiting manager confirmation.',
    data: booking
  });
});

// @desc    Create booking by manager (for students who call or pay physically)
// @route   POST /api/bookings/manager-create
// @access  Private (Manager, Admin)
export const createBookingByManager = asyncHandler(async (req, res) => {
  const {
    student_id,
    hostel_id,
    room_id,
    booking_dates,
    special_requests,
    payment_status = 'pending',
    payment_method = 'manual'
  } = req.body;

  // Check if room exists and is available
  const room = await Room.findById(room_id).populate('hostel_id');
  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check authorization - manager can only book in their own hostel
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  if (req.user.role === 'manager') {
    if (hostel.manager_id.toString() !== req.user.id) {
      res.status(403);
      throw new Error('Not authorized to create bookings in this hostel');
    }
  }

  // Check if hostel is approved (even managers should only book approved hostels)
  if (hostel.approval_status !== 'approved') {
    res.status(403);
    throw new Error('This hostel is not yet approved for bookings. Please wait for admin approval.');
  }

  if (room.hostel_id._id.toString() !== hostel_id) {
    res.status(400);
    throw new Error('Room does not belong to the specified hostel');
  }

  if (!room.is_available || room.available_slots <= 0) {
    res.status(400);
    throw new Error('Room is not available');
  }

  // Get student
  const student = await User.findById(student_id);
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  if (student.role !== 'student') {
    res.status(400);
    throw new Error('User is not a student');
  }

  // Gender validation
  const studentGender = student.gender?.toLowerCase();
  
  if (!studentGender) {
    res.status(400);
    throw new Error('Student gender is required. Please update student profile with gender information.');
  }

  // Check existing occupants' genders to ensure gender consistency
  if (room.occupants.length > 0) {
    const occupants = await User.find({ _id: { $in: room.occupants } });
    const occupantGenders = occupants.map(o => o.gender?.toLowerCase()).filter(Boolean);
    
    if (occupantGenders.length > 0) {
      const uniqueGenders = [...new Set(occupantGenders)];
      
      // If room already has occupants of one gender, new bookings must match that gender
      if (uniqueGenders.length === 1) {
        if (uniqueGenders[0] !== studentGender) {
          res.status(400);
          throw new Error(`This room already has ${uniqueGenders[0]} occupants. Only ${uniqueGenders[0]} students can book the remaining slots.`);
        }
      } else if (uniqueGenders.length > 1) {
        // This shouldn't happen, but handle it just in case
        res.status(400);
        throw new Error('Room has mixed gender occupants. This is not allowed.');
      }
    }
  }

  // If room is gender-specific (not mixed), validate against room gender
  if (room.gender && room.gender !== 'mixed') {
    if (studentGender !== room.gender) {
      res.status(400);
      throw new Error(`This room is restricted to ${room.gender === 'male' ? 'male' : 'female'} students only. Student gender is ${studentGender}.`);
    }
  }

  // Check if student already has a pending or approved booking
  const existingBooking = await Booking.findOne({
    student_id: student_id,
    status: { $in: ['pending', 'approved', 'confirmed'] }
  });

  if (existingBooking) {
    res.status(400);
    throw new Error('Student already has an active booking');
  }

  // Hostel is already fetched earlier in the function, use it for pricing
  // Calculate pricing based on hostel's pricing model
  // Price is stored per room (not per person), so use it directly
  const rate = hostel.use_semester_pricing 
    ? (room.price.semester || 0)
    : (room.price.yearly || 0);
  const duration = booking_dates.duration_semesters;
  const totalAmount = rate * duration;

  // Calculate due date (7 days from booking, or null if already paid)
  const dueDate = payment_status === 'paid' ? null : new Date();
  if (dueDate) {
    dueDate.setDate(dueDate.getDate() + 7);
  }

  // Create booking with approved status (since manager is creating it)
  const booking = await Booking.create({
    student_id,
    hostel_id,
    room_id,
    booking_dates,
    status: 'approved', // Auto-approve when manager creates
    payment_status: payment_status,
    pricing: {
      semester_rate: hostel.use_semester_pricing ? rate : 0,
      yearly_rate: hostel.use_semester_pricing ? 0 : rate,
      total_amount: totalAmount,
      security_deposit: 0
    },
    payment_details: {
      method: payment_method,
      due_date: dueDate,
      payment_date: payment_status === 'paid' ? new Date() : null
    },
    payment: {
      method: payment_method,
      status: payment_status === 'paid' ? 'paid' : 'unpaid',
      amount: payment_status === 'paid' ? totalAmount : null
    },
    special_requests,
    approved_by: req.user.id,
    approval_date: new Date()
  });

  // Add student to room occupants and update room slots
  if (!room.occupants.includes(student_id)) {
    room.occupants.push(student_id);
    // Clear reservation since booking is being created/approved
    room.reservedBy = null;
    room.reservedUntil = null;
    // Room model's pre-save hook will update available_slots and status automatically
    await room.save();
  }

  // Update student's hostel and room
  await User.findByIdAndUpdate(student_id, {
    hostel_id: booking.hostel_id,
    room_id: booking.room_id
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate('student_id', 'name email contact gender')
    .populate('hostel_id', 'name location contact_info images')
    .populate('room_id', 'room_number type price gender capacity available_slots')
    .populate('approved_by', 'name email contact signature_url');

  // Auto-generate PDF receipt for manager-created bookings
  if (populatedBooking.status === 'approved') {
    try {
      // Get hostel logo if available
      const hostelLogo = populatedBooking.hostel_id.images?.find(img => img.is_primary)?.url || 
                         populatedBooking.hostel_id.images?.[0]?.url || null;

      // Get manager signature if available
      const managerSignature = populatedBooking.approved_by?.signature_url || req.user.signature_url || null;

      const receiptData = {
        studentName: populatedBooking.student_id.name,
        studentEmail: populatedBooking.student_id.email,
        studentPhone: populatedBooking.student_id.contact?.phone || 'N/A',
        hostelName: populatedBooking.hostel_id.name,
        roomNumber: populatedBooking.room_id.room_number,
        roomType: populatedBooking.room_id.type?.charAt(0).toUpperCase() + populatedBooking.room_id.type?.slice(1) || 'Standard',
        bookingReference: populatedBooking.reference_code || populatedBooking._id.toString().slice(-8).toUpperCase(),
        amountPaid: populatedBooking.pricing.total_amount,
        transactionId: populatedBooking.payment_details.transaction_id || populatedBooking.payment.providerPaymentId || 'N/A',
        paymentMethod: populatedBooking.payment_details.method || populatedBooking.payment.method || 'Manual',
        approvalDate: populatedBooking.approval_date || new Date(),
        managerName: populatedBooking.approved_by?.name || req.user.name,
        managerPhone: populatedBooking.approved_by?.contact?.phone || req.user.contact?.phone || 'N/A',
        hostelAddress: populatedBooking.hostel_id.location?.address || populatedBooking.hostel_id.contact_info?.address || '',
        checkInDate: populatedBooking.booking_dates.check_in,
        checkOutDate: populatedBooking.booking_dates.check_out,
        bookingId: populatedBooking._id.toString(),
        hostelLogoUrl: hostelLogo,
        managerSignatureUrl: managerSignature,
        verificationUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-receipt/${populatedBooking._id}`
      };

      // Generate PDF
      const pdfBuffer = await generateBookingReceipt(receiptData);

      // Save to file
      const filename = `receipt_${populatedBooking.reference_code || populatedBooking._id.toString()}_${Date.now()}.pdf`;
      const filePath = await saveReceiptToFile(pdfBuffer, filename);
      
      // Save receipt URL to booking
      const relativePath = path.relative(path.join(__dirname, '..'), filePath).replace(/\\/g, '/');
      populatedBooking.receiptUrl = relativePath;
      await populatedBooking.save();

      // Send email notification to student
      try {
        const receiptUrl = `/bookings/${populatedBooking._id}/receipt`;
        await sendBookingReceiptEmail(
          populatedBooking.student_id.email,
          populatedBooking.student_id.name,
          receiptData.bookingReference,
          receiptUrl
        );
      } catch (emailError) {
        console.error('Failed to send receipt email:', emailError);
        // Don't fail the booking creation if email fails
      }
    } catch (receiptError) {
      console.error('Failed to generate receipt:', receiptError);
      // Don't fail the booking creation if receipt generation fails
    }
  }

  res.status(201).json({
    success: true,
    message: 'Booking created and approved successfully',
    data: populatedBooking
  });
});

// @desc    Approve booking (Manager)
// @route   PATCH /api/bookings/:id/approve
// @access  Private (Manager, Admin)
export const approveBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const booking = await Booking.findById(id)
    .populate('room_id')
    .populate('hostel_id');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify manager owns the hostel
  if (req.user.role !== 'admin' && booking.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to approve bookings for this hostel');
  }

  if (booking.status !== 'awaiting_confirmation' && booking.status !== 'pending') {
    res.status(400);
    throw new Error(`Cannot approve booking with status: ${booking.status}`);
  }

  // Update booking
  booking.status = 'approved';
  booking.payment_status = 'confirmed';
  booking.payment.status = 'paid';
  booking.payment.verifiedBy = req.user.id;
  booking.payment.verifiedAt = new Date();
  booking.approved_by = req.user.id;
  booking.approval_date = new Date();
  booking.expiresAt = null; // Remove expiration
  booking.booking_expiry = null;
  await booking.save();

  // Update room
  const room = booking.room_id;
  if (room) {
    // Add student to room occupants
    if (!room.occupants.includes(booking.student_id)) {
      room.occupants.push(booking.student_id);
    }
    // Clear reservation since booking is being approved
    room.reservedBy = null;
    room.reservedUntil = null;
    // Room model's pre-save hook will update available_slots and status automatically
    // (status will be 'booked' if fully occupied, 'available' if slots remain)
    await room.save();
  }

  // Update student's hostel and room
  await User.findByIdAndUpdate(booking.student_id, {
    hostel_id: booking.hostel_id._id,
    room_id: booking.room_id._id
  });

  // Populate booking for receipt generation
  const populatedBooking = await Booking.findById(booking._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info images')
    .populate('room_id', 'room_number type price')
    .populate('approved_by', 'name contact signature_url');

  // Auto-generate PDF receipt
  try {
      // Get hostel logo if available
      const hostelLogo = populatedBooking.hostel_id.images?.find(img => img.is_primary)?.url || 
                         populatedBooking.hostel_id.images?.[0]?.url || null;

      // Get manager signature if available
      const managerSignature = populatedBooking.approved_by?.signature_url || req.user.signature_url || null;

      const receiptData = {
        studentName: populatedBooking.student_id.name,
        studentEmail: populatedBooking.student_id.email,
        studentPhone: populatedBooking.student_id.contact?.phone || 'N/A',
        hostelName: populatedBooking.hostel_id.name,
        roomNumber: populatedBooking.room_id.room_number,
        roomType: populatedBooking.room_id.type?.charAt(0).toUpperCase() + populatedBooking.room_id.type?.slice(1) || 'Standard',
        bookingReference: populatedBooking.reference_code || populatedBooking._id.toString().slice(-8).toUpperCase(),
        amountPaid: populatedBooking.pricing.total_amount,
        transactionId: populatedBooking.payment_details.transaction_id || populatedBooking.payment.providerPaymentId || 'N/A',
        paymentMethod: populatedBooking.payment_details.method || populatedBooking.payment.method || 'Manual',
        approvalDate: populatedBooking.approval_date || new Date(),
        managerName: populatedBooking.approved_by?.name || req.user.name,
        managerPhone: populatedBooking.approved_by?.contact?.phone || req.user.contact?.phone || 'N/A',
        hostelAddress: populatedBooking.hostel_id.location?.address || populatedBooking.hostel_id.contact_info?.address || '',
        checkInDate: populatedBooking.booking_dates.check_in,
        checkOutDate: populatedBooking.booking_dates.check_out,
        bookingId: populatedBooking._id.toString(),
        hostelLogoUrl: hostelLogo,
        managerSignatureUrl: managerSignature,
        verificationUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-receipt/${populatedBooking._id}`
      };

      // Generate PDF
      const pdfBuffer = await generateBookingReceipt(receiptData);

    // Save to file
    const filename = `receipt_${populatedBooking.reference_code || populatedBooking._id.toString()}_${Date.now()}.pdf`;
    const filePath = await saveReceiptToFile(pdfBuffer, filename);
    
    // Save receipt URL to booking (relative path from backend root)
    const relativePath = path.relative(path.join(__dirname, '..'), filePath).replace(/\\/g, '/');
    populatedBooking.receiptUrl = relativePath;
    await populatedBooking.save();

    // Send email notification to student
    try {
      const receiptUrl = `/bookings/${populatedBooking._id}/receipt`;
      await sendBookingReceiptEmail(
        populatedBooking.student_id.email,
        populatedBooking.student_id.name,
        receiptData.bookingReference,
        receiptUrl
      );
    } catch (emailError) {
      console.error('Failed to send receipt email:', emailError);
      // Don't fail the approval if email fails
    }
  } catch (receiptError) {
    console.error('Failed to generate receipt:', receiptError);
    // Don't fail the approval if receipt generation fails
  }

  res.json({
    success: true,
    message: 'Booking approved successfully',
    data: populatedBooking
  });
});

// @desc    Reject booking (Manager)
// @route   PATCH /api/bookings/:id/reject
// @access  Private (Manager, Admin)
export const rejectBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rejection_reason } = req.body;

  const booking = await Booking.findById(id)
    .populate('room_id')
    .populate('hostel_id');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify manager owns the hostel
  if (req.user.role !== 'admin' && booking.hostel_id.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to reject bookings for this hostel');
  }

  if (booking.status !== 'awaiting_confirmation' && booking.status !== 'pending') {
    res.status(400);
    throw new Error(`Cannot reject booking with status: ${booking.status}`);
  }

  // Update booking
  booking.status = 'rejected';
  booking.payment_status = 'failed';
  booking.payment.status = 'failed';
  booking.rejection_reason = rejection_reason || 'Payment verification failed';
  booking.expiresAt = null;
  booking.booking_expiry = null;
  await booking.save();

  // Release room reservation
  const room = booking.room_id;
  if (room) {
    room.status = 'available';
    room.reservedBy = null;
    room.reservedUntil = null;
    await room.save();
  }

  // TODO: Delete receipt file from storage if needed

  const populatedBooking = await Booking.findById(booking._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info')
    .populate('room_id', 'room_number type price');

  res.json({
    success: true,
    message: 'Booking rejected',
    data: populatedBooking
  });
});

// @desc    Get pending payment verifications (Manager)
// @route   GET /api/bookings/pending-verifications
// @access  Private (Manager, Admin)
export const getPendingVerifications = asyncHandler(async (req, res) => {
  const { hostel_id } = req.query;

  let query = {
    status: { $in: ['pending', 'awaiting_confirmation'] }
  };

  // If manager, only show bookings for their hostels
  if (req.user.role === 'manager') {
    const hostels = await Hostel.find({ manager_id: req.user.id }).select('_id');
    const hostelIds = hostels.map(h => h._id);
    query.hostel_id = { $in: hostelIds };
  } else if (hostel_id) {
    query.hostel_id = hostel_id;
  }

  const bookings = await Booking.find(query)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info payment_info')
    .populate('room_id', 'room_number type price')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    count: bookings.length,
    data: bookings
  });
});

// @desc    Search students by email or name (for manager booking)
// @route   GET /api/bookings/search-students
// @access  Private (Manager, Admin)
export const searchStudents = asyncHandler(async (req, res) => {
  const { search, limit = 10 } = req.query;

  if (!search || search.trim().length < 2) {
    res.status(400);
    throw new Error('Search term must be at least 2 characters');
  }

  const query = {
    role: 'student',
    $or: [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ]
  };

  const students = await User.find(query)
    .select('name email contact gender')
    .limit(parseInt(limit))
    .sort({ name: 1 });

  res.json({
    success: true,
    data: students
  });
});

// @desc    Generate and download booking receipt PDF
// @route   GET /api/bookings/:bookingId/receipt
// @access  Private (Student, Manager, Admin)
export const downloadBookingReceipt = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;

  // Find booking with all necessary populated data
  const booking = await Booking.findById(bookingId)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info images')
    .populate('room_id', 'room_number type')
    .populate('approved_by', 'name contact signature_url');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Check authorization - student can only download their own receipt
  if (req.user.role === 'student' && booking.student_id._id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to download this receipt');
  }

  // Check if booking is approved
  if (booking.status !== 'approved') {
    res.status(400);
    throw new Error('Receipt is only available for approved bookings');
  }

  // Check if receipt already exists
  let pdfBuffer;
  if (booking.receiptUrl) {
    // Receipt already generated, read from file
    const fs = await import('fs');
    const receiptPath = path.join(__dirname, '..', booking.receiptUrl);
    if (fs.existsSync(receiptPath)) {
      pdfBuffer = fs.readFileSync(receiptPath);
    } else {
      // File doesn't exist, regenerate
      pdfBuffer = null;
    }
  }

  // Generate receipt if not exists
  if (!pdfBuffer) {
    // Get hostel logo if available
    const hostelLogo = booking.hostel_id.images?.find(img => img.is_primary)?.url || 
                       booking.hostel_id.images?.[0]?.url || null;

    // Get manager signature if available (from User model - would need to be added)
    const managerSignature = booking.approved_by?.signature_url || null;

    // Prepare receipt data with new fields
    const receiptData = {
      studentName: booking.student_id.name,
      studentEmail: booking.student_id.email,
      studentPhone: booking.student_id.contact?.phone || 'N/A',
      hostelName: booking.hostel_id.name,
      roomNumber: booking.room_id.room_number,
      roomType: booking.room_id.type?.charAt(0).toUpperCase() + booking.room_id.type?.slice(1) || 'Standard',
      bookingReference: booking.reference_code || booking._id.toString().slice(-8).toUpperCase(),
      amountPaid: booking.pricing.total_amount,
      transactionId: booking.payment_details.transaction_id || booking.payment.providerPaymentId || 'N/A',
      paymentMethod: booking.payment_details.method || booking.payment.method || 'Manual',
      approvalDate: booking.approval_date || booking.updatedAt,
      managerName: booking.approved_by?.name || 'Manager',
      managerPhone: booking.approved_by?.contact?.phone || 'N/A',
      hostelAddress: booking.hostel_id.location?.address || booking.hostel_id.contact_info?.address || '',
      checkInDate: booking.booking_dates.check_in,
      checkOutDate: booking.booking_dates.check_out,
      bookingId: booking._id.toString(),
      hostelLogoUrl: hostelLogo,
      managerSignatureUrl: managerSignature,
      verificationUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-receipt/${booking._id}`
    };

    // Generate PDF
    pdfBuffer = await generateBookingReceipt(receiptData);

    // Save to file
    const filename = `receipt_${booking.reference_code || booking._id.toString()}_${Date.now()}.pdf`;
    const filePath = await saveReceiptToFile(pdfBuffer, filename);
    
    // Save receipt URL to booking (relative path from backend root)
    const relativePath = path.relative(path.join(__dirname, '..'), filePath).replace(/\\/g, '/');
    booking.receiptUrl = relativePath;
    await booking.save();
  }

  // Set response headers for PDF download
  const filename = `Booking_Receipt_${booking.reference_code || booking._id.toString().slice(-8)}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', pdfBuffer.length);

  // Send PDF
  res.send(pdfBuffer);
});

// @desc    Verify receipt authenticity (Public endpoint for QR code scanning)
// @route   GET /api/bookings/verify/:bookingId
// @access  Public
export const verifyReceipt = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;

  // Find booking
  const booking = await Booking.findById(bookingId)
    .populate('student_id', 'name email')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type')
    .populate('approved_by', 'name');

  if (!booking) {
    return res.status(404).json({
      success: false,
      message: 'Receipt not found. This booking does not exist.'
    });
  }

  // Check if booking is approved
  if (booking.status !== 'approved') {
    return res.status(400).json({
      success: false,
      message: 'This receipt is not valid. Booking status: ' + booking.status,
      booking: {
        status: booking.status,
        reference: booking.reference_code
      }
    });
  }

  // Return verification details
  res.json({
    success: true,
    message: 'Receipt verified successfully',
    verified: true,
    booking: {
      reference: booking.reference_code || booking._id.toString().slice(-8).toUpperCase(),
      status: booking.status,
      student: {
        name: booking.student_id?.name || 'N/A'
      },
      hostel: {
        name: booking.hostel_id?.name || 'N/A',
        location: booking.hostel_id?.location?.address || 'N/A'
      },
      room: {
        number: booking.room_id?.room_number || 'N/A',
        type: booking.room_id?.type || 'N/A'
      },
      amount: booking.pricing?.total_amount || 0,
      approvalDate: booking.approval_date,
      approvedBy: booking.approved_by?.name || 'Manager'
    },
    verificationDate: new Date()
  });
});
