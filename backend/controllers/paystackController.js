import asyncHandler from 'express-async-handler';
import Hostel from '../models/Hostel.js';
import Payment from '../models/Payment.js';
import Booking from '../models/Booking.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { verifySubaccount, initializeTransaction, verifyTransaction, verifyWebhookSignature } from '../utils/paystack.js';

// @desc    Verify Paystack subaccount
// @route   POST /api/payments/verify-subaccount
// @access  Private (Manager)
export const verifySubaccountCode = asyncHandler(async (req, res) => {
  const { subaccount_code, hostel_id } = req.body;

  if (!subaccount_code) {
    res.status(400);
    throw new Error('Subaccount code is required');
  }

  if (!hostel_id) {
    res.status(400);
    throw new Error('Hostel ID is required');
  }

  // Verify manager owns the hostel
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this hostel');
  }

  // Verify subaccount with Paystack
  const verification = await verifySubaccount(subaccount_code);

  if (!verification.success) {
    res.status(400);
    throw new Error(verification.message || 'Failed to verify subaccount');
  }

  // Update hostel with verified subaccount
  hostel.paystack_settings = {
    ...hostel.paystack_settings,
    subaccount_code: verification.data.subaccount_code,
    subaccount_business_name: verification.data.business_name,
    subaccount_verified: true,
    subaccount_verified_at: new Date()
  };

  await hostel.save();

  res.json({
    success: true,
    message: 'Subaccount verified successfully',
    data: {
      subaccount_code: verification.data.subaccount_code,
      business_name: verification.data.business_name,
      settlement_bank: verification.data.settlement_bank,
      account_number: verification.data.account_number
    }
  });
});

// @desc    Update hostel payment settings
// @route   PATCH /api/payments/hostel-settings
// @access  Private (Manager)
export const updateHostelPaymentSettings = asyncHandler(async (req, res) => {
  const { hostel_id, enable_online_payments, subaccount_code } = req.body;

  if (!hostel_id) {
    res.status(400);
    throw new Error('Hostel ID is required');
  }

  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  if (req.user.role !== 'admin' && hostel.manager_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this hostel');
  }

  // If enabling online payments, subaccount must be verified
  if (enable_online_payments === true) {
    if (!hostel.paystack_settings?.subaccount_verified) {
      res.status(400);
      throw new Error('Please verify your Paystack subaccount before enabling online payments');
    }
  }

  // Update settings
  if (enable_online_payments !== undefined) {
    hostel.paystack_settings.enable_online_payments = enable_online_payments;
  }

  await hostel.save();

  res.json({
    success: true,
    message: 'Payment settings updated successfully',
    data: hostel.paystack_settings
  });
});

// @desc    Initialize Paystack payment
// @route   POST /api/payments/initialize
// @access  Private (Student)
export const initializePayment = asyncHandler(async (req, res) => {
  const { booking_id } = req.body;

  if (!booking_id) {
    res.status(400);
    throw new Error('Booking ID is required');
  }

  // Get booking
  const booking = await Booking.findById(booking_id)
    .populate('hostel_id')
    .populate('room_id')
    .populate('student_id');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify student owns the booking
  if (booking.student_id._id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to pay for this booking');
  }

  // Check if booking is in a valid state for payment
  if (booking.status !== 'pending') {
    res.status(400);
    throw new Error(`Cannot pay for booking with status: ${booking.status}`);
  }

  // Check if hostel has online payments enabled
  if (!booking.hostel_id.paystack_settings?.enable_online_payments) {
    res.status(400);
    throw new Error('Online payments are not enabled for this hostel');
  }

  // Check if subaccount is verified
  if (!booking.hostel_id.paystack_settings?.subaccount_verified) {
    res.status(400);
    throw new Error('Hostel payment settings are not properly configured');
  }

  // Check for existing payment
  const existingPayment = await Payment.findOne({
    booking_id: booking._id,
    status: { $in: ['pending', 'success'] }
  });

  if (existingPayment) {
    res.status(400);
    throw new Error('Payment already exists for this booking');
  }

  // Generate unique reference
  const reference = `HUB-${booking.hostel_id.name.substring(0, 3).toUpperCase()}-${booking.room_id.room_number}-${Date.now()}`;

  // Initialize transaction
  const callbackUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/student-dashboard/bookings?payment_callback=true`;
  
  const transactionData = {
    email: booking.student_id.email,
    amount: booking.pricing.total_amount,
    reference: reference,
    callback_url: callbackUrl,
    subaccount_code: booking.hostel_id.paystack_settings.subaccount_code,
    metadata: {
      booking_id: booking._id.toString(),
      hostel_id: booking.hostel_id._id.toString(),
      room_id: booking.room_id._id.toString(),
      manager_id: booking.hostel_id.manager_id.toString(),
      student_id: booking.student_id._id.toString()
    }
  };

  const initResult = await initializeTransaction(transactionData);

  if (!initResult.success) {
    res.status(400);
    throw new Error(initResult.message || 'Failed to initialize payment');
  }

  // Create payment record
  const payment = await Payment.create({
    booking_id: booking._id,
    student_id: booking.student_id._id,
    hostel_id: booking.hostel_id._id,
    manager_id: booking.hostel_id.manager_id,
    room_id: booking.room_id._id,
    payment_method: 'paystack',
    paystack_reference: reference,
    paystack_subaccount_code: booking.hostel_id.paystack_settings.subaccount_code,
    amount: booking.pricing.total_amount,
    currency: booking.hostel_id.price_per_room.currency || 'GHS',
    status: 'pending'
  });

  res.json({
    success: true,
    message: 'Payment initialized successfully',
    data: {
      authorization_url: initResult.data.authorization_url,
      access_code: initResult.data.access_code,
      reference: initResult.data.reference,
      payment_id: payment._id
    }
  });
});

// @desc    Verify Paystack payment (callback)
// @route   GET /api/payments/verify/:reference
// @access  Public (called by Paystack)
export const verifyPayment = asyncHandler(async (req, res) => {
  const { reference } = req.params;

  if (!reference) {
    res.status(400);
    throw new Error('Payment reference is required');
  }

  // Find payment
  const payment = await Payment.findOne({ paystack_reference: reference })
    .populate('booking_id')
    .populate('room_id');

  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }

  // Verify transaction with Paystack
  const verification = await verifyTransaction(reference);

  if (!verification.success) {
    res.status(400);
    throw new Error(verification.message || 'Payment verification failed');
  }

  const transaction = verification.data;

  // Update payment record
  payment.paystack_transaction_id = transaction.reference;
  payment.paystack_authorization_code = transaction.authorization?.authorization_code;
  payment.paystack_response = transaction;
  payment.verified = true;
  payment.verified_at = new Date();

  // Handle payment status
  if (transaction.status === 'success') {
    payment.status = 'success';

    // Update booking
    const booking = payment.booking_id;
    booking.status = 'approved';
    booking.payment_status = 'confirmed';
    booking.payment.status = 'paid';
    booking.payment.method = 'paystack';
    booking.payment.reference = reference;
    booking.expiresAt = null;
    booking.booking_expiry = null;
    await booking.save();

    // Update room
    const room = payment.room_id;
    if (room) {
      if (!room.occupants.includes(booking.student_id)) {
        room.occupants.push(booking.student_id);
      }
      // Clear reservation since payment is confirmed
      room.reservedBy = null;
      room.reservedUntil = null;
      // Pre-save hook will update available_slots and status automatically
      // (status will be 'booked' if fully occupied, 'available' if slots remain)
      await room.save();
    }

    // Update student
    await User.findByIdAndUpdate(booking.student_id, {
      hostel_id: booking.hostel_id,
      room_id: booking.room_id
    });
  } else {
    payment.status = 'failed';
    payment.failure_reason = transaction.gateway_response || 'Payment failed';
  }

  await payment.save();

  res.json({
    success: true,
    message: 'Payment verified',
    data: {
      status: payment.status,
      booking_id: payment.booking_id._id
    }
  });
});

// @desc    Paystack webhook handler
// @route   POST /api/payments/paystack-webhook
// @access  Public (called by Paystack)
export const handlePaystackWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-paystack-signature'];

  if (!signature) {
    res.status(400);
    throw new Error('Missing Paystack signature');
  }

  // Verify webhook signature
  const isValid = verifyWebhookSignature(signature, req.body);

  if (!isValid) {
    res.status(400);
    throw new Error('Invalid webhook signature');
  }

  const event = body;

  // Handle different event types
  if (event.event === 'charge.success') {
    const transaction = event.data;
    const reference = transaction.reference;

    // Find payment
    const payment = await Payment.findOne({ paystack_reference: reference })
      .populate('booking_id')
      .populate('room_id');

    if (payment && payment.status === 'pending') {
      // Update payment
      payment.paystack_transaction_id = transaction.id.toString();
      payment.paystack_authorization_code = transaction.authorization?.authorization_code;
      payment.paystack_response = transaction;
      payment.status = 'success';
      payment.verified = true;
      payment.verified_at = new Date();
      await payment.save();

      // Update booking
      const booking = payment.booking_id;
      booking.status = 'approved';
      booking.payment_status = 'confirmed';
      booking.payment.status = 'paid';
      booking.payment.method = 'paystack';
      booking.payment.reference = reference;
      booking.expiresAt = null;
      booking.booking_expiry = null;
      await booking.save();

      // Update room
      const room = payment.room_id;
      if (room) {
        if (!room.occupants.includes(booking.student_id)) {
          room.occupants.push(booking.student_id);
        }
        // Clear reservation since payment is confirmed
        room.reservedBy = null;
        room.reservedUntil = null;
        // Pre-save hook will update available_slots and status automatically
        // (status will be 'booked' if fully occupied, 'available' if slots remain)
        await room.save();
      }

      // Update student
      await User.findByIdAndUpdate(booking.student_id, {
        hostel_id: booking.hostel_id,
        room_id: booking.room_id
      });
    }
  } else if (event.event === 'charge.failed') {
    const transaction = event.data;
    const reference = transaction.reference;

    // Find payment
    const payment = await Payment.findOne({ paystack_reference: reference });

    if (payment && payment.status === 'pending') {
      payment.status = 'failed';
      payment.failure_reason = transaction.gateway_response || 'Payment failed';
      payment.paystack_response = transaction;
      await payment.save();

      // Release room reservation if booking exists
      const booking = await Booking.findById(payment.booking_id);
      if (booking && booking.status === 'pending') {
        const room = await Room.findById(booking.room_id);
        if (room && room.status === 'reserved') {
          room.status = 'available';
          room.reservedBy = null;
          room.reservedUntil = null;
          await room.save();
        }
      }
    }
  }

  // Always return 200 to acknowledge receipt
  res.status(200).json({ received: true });
});

// @desc    Get payment history for manager
// @route   GET /api/payments/history
// @access  Private (Manager)
export const getPaymentHistory = asyncHandler(async (req, res) => {
  const { hostel_id, status, limit = 50, page = 1 } = req.query;

  let query = {};

  // Filter by manager
  if (req.user.role === 'manager') {
    query.manager_id = req.user.id;
  }

  // Filter by hostel
  if (hostel_id) {
    query.hostel_id = hostel_id;
  }

  // Filter by status
  if (status) {
    query.status = status;
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'student_id', select: 'name email' },
      { path: 'hostel_id', select: 'name' },
      { path: 'room_id', select: 'room_number' },
      { path: 'booking_id', select: 'reference_code' }
    ]
  };

  const payments = await Payment.paginate(query, options);

  res.json({
    success: true,
    data: payments
  });
});

// @desc    Get payment statistics for manager
// @route   GET /api/payments/stats
// @access  Private (Manager)
export const getPaymentStats = asyncHandler(async (req, res) => {
  const { hostel_id } = req.query;

  let query = { manager_id: req.user.id };

  if (hostel_id) {
    query.hostel_id = hostel_id;
  }

  // Get total revenue (successful payments only)
  const totalRevenue = await Payment.aggregate([
    { $match: { ...query, status: 'success' } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);

  // Get payment counts by status
  const statusCounts = await Payment.aggregate([
    { $match: query },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);

  // Get payment counts by method
  const methodCounts = await Payment.aggregate([
    { $match: query },
    { $group: { _id: '$payment_method', count: { $sum: 1 } } }
  ]);

  // Get recent payments (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentRevenue = await Payment.aggregate([
    {
      $match: {
        ...query,
        status: 'success',
        createdAt: { $gte: thirtyDaysAgo }
      }
    },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);

  res.json({
    success: true,
    data: {
      total_revenue: totalRevenue[0]?.total || 0,
      recent_revenue: recentRevenue[0]?.total || 0,
      status_counts: statusCounts.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      method_counts: methodCounts.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {})
    }
  });
});

