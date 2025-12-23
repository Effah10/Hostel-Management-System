import asyncHandler from 'express-async-handler';
import Stripe from 'stripe';
import Booking from '../models/Booking.js';
import PaymentLog from '../models/PaymentLog.js';
import Room from '../models/Room.js';
import User from '../models/User.js';

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy');

// @desc    Initiate payment (create payment intent)
// @route   POST /api/v1/payments/initiate
// @access  Private (Student)
export const initiatePayment = asyncHandler(async (req, res) => {
  const { bookingId, paymentMethod } = req.body;
  const studentId = req.user.id;

  // Get booking
  const booking = await Booking.findById(bookingId).populate('hostel_id room_id');
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify booking belongs to student
  if (booking.student_id.toString() !== studentId) {
    res.status(403);
    throw new Error('Unauthorized access to this booking');
  }

  // Check if booking is still pending
  if (booking.status !== 'pending') {
    res.status(400);
    throw new Error(`Cannot process payment for ${booking.status} booking`);
  }

  // Check if booking has expired
  if (booking.expiresAt && new Date() > booking.expiresAt) {
    booking.status = 'expired';
    await booking.save();
    res.status(400);
    throw new Error('Booking has expired. Please create a new booking.');
  }

  const amount = booking.pricing.total_amount;

  if (paymentMethod === 'stripe' || paymentMethod === 'online') {
    // Create Stripe PaymentIntent
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency: 'ghs', // Ghana Cedis
        metadata: {
          bookingId: booking._id.toString(),
          studentId: studentId,
          hostelId: booking.hostel_id._id.toString(),
          roomId: booking.room_id._id.toString()
        },
        description: `Booking for ${booking.hostel_id.name} - Room ${booking.room_id.room_number}`
      });

      // Create payment log
      await PaymentLog.create({
        booking_id: bookingId,
        student_id: studentId,
        provider: 'stripe',
        providerPaymentId: paymentIntent.id,
        amount: amount,
        currency: 'GHS',
        status: 'pending',
        paymentMethod: 'card',
        providerPayload: {
          intentId: paymentIntent.id,
          clientSecret: paymentIntent.client_secret
        }
      });

      // Update booking payment info
      booking.payment = {
        method: 'stripe',
        providerPaymentId: paymentIntent.id,
        amount: amount,
        status: 'unpaid'
      };
      await booking.save();

      res.status(200).json({
        success: true,
        message: 'Payment intent created successfully',
        data: {
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
          amount: amount
        }
      });
    } catch (error) {
      console.error('Stripe error:', error);
      res.status(500);
      throw new Error(`Payment processing error: ${error.message}`);
    }
  } else if (paymentMethod === 'manual') {
    // Manual payment - student will upload receipt
    booking.payment = {
      method: 'manual',
      amount: amount,
      status: 'unpaid'
    };
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Please upload your payment receipt',
      data: {
        bookingId: booking._id,
        amount: amount,
        uploadEndpoint: `/api/v1/payments/receipt/upload`
      }
    });
  } else {
    res.status(400);
    throw new Error('Invalid payment method');
  }
});

// @desc    Handle Stripe webhook
// @route   POST /api/v1/payments/webhook
// @access  Public (but verified)
export const handleStripeWebhook = asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object;
    const bookingId = paymentIntent.metadata.bookingId;

    // Get booking
    const booking = await Booking.findById(bookingId).populate('room_id');
    
    if (!booking) {
      console.error('Booking not found for payment intent:', paymentIntent.id);
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Update booking status
    booking.status = 'confirmed';
    booking.payment_status = 'confirmed';
    booking.payment.status = 'paid';
    booking.payment.providerPaymentId = paymentIntent.id;
    await booking.save();

    // Update room occupancy
    const room = await Room.findById(booking.room_id._id);
    if (room) {
      // Add student to occupants if not already there
      if (!room.occupants.includes(booking.student_id)) {
        room.occupants.push(booking.student_id);
        // Clear reservation since payment is confirmed
        room.reservedBy = null;
        room.reservedUntil = null;
        // Pre-save hook will update available_slots and status automatically
        await room.save();
      }
    }

    // Update payment log
    await PaymentLog.findOneAndUpdate(
      { providerPaymentId: paymentIntent.id },
      {
        status: 'success',
        webhookData: event.data.object,
        $set: { updatedAt: new Date() }
      }
    );

    console.log(`Payment confirmed for booking ${bookingId}`);
  } else if (event.type === 'payment_intent.payment_failed') {
    const paymentIntent = event.data.object;
    
    // Update payment log
    await PaymentLog.findOneAndUpdate(
      { providerPaymentId: paymentIntent.id },
      {
        status: 'failed',
        errorMessage: paymentIntent.last_payment_error?.message || 'Payment failed',
        webhookData: event.data.object
      }
    );

    console.log(`Payment failed for intent ${paymentIntent.id}`);
  }

  res.json({ received: true });
});

// @desc    Upload payment receipt
// @route   POST /api/v1/payments/receipt/upload
// @access  Private (Student)
export const uploadReceipt = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const studentId = req.user.id;

  // Check if file was uploaded
  if (!req.file) {
    res.status(400);
    throw new Error('Please upload a receipt file');
  }

  // Get booking
  const booking = await Booking.findById(bookingId);
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify booking belongs to student
  if (booking.student_id.toString() !== studentId) {
    res.status(403);
    throw new Error('Unauthorized access to this booking');
  }

  // Check if booking is still pending
  if (booking.status !== 'pending') {
    res.status(400);
    throw new Error(`Cannot upload receipt for ${booking.status} booking`);
  }

  // File URL (assuming multer + cloudinary or similar storage)
  const receiptUrl = req.file.path || req.file.location || `/uploads/${req.file.filename}`;

  // Update booking
  booking.payment = {
    method: 'manual',
    amount: booking.pricing.total_amount,
    status: 'pending_verification',
    receiptUrl: receiptUrl
  };
  booking.payment_status = 'pending_verification';
  await booking.save();

  // Create payment log
  await PaymentLog.create({
    booking_id: bookingId,
    student_id: studentId,
    provider: 'manual',
    amount: booking.pricing.total_amount,
    currency: 'GHS',
    status: 'pending',
    paymentMethod: 'manual_receipt',
    receiptUrl: receiptUrl,
    notes: 'Manual receipt uploaded, pending verification'
  });

  res.status(200).json({
    success: true,
    message: 'Receipt uploaded successfully. Pending manager verification.',
    data: {
      bookingId: booking._id,
      receiptUrl: receiptUrl,
      status: 'pending_verification'
    }
  });
});

// @desc    Verify payment (manager/admin)
// @route   PATCH /api/v1/payments/:bookingId/verify
// @access  Private (Manager/Admin)
export const verifyPayment = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { approved, notes } = req.body;
  const managerId = req.user.id;

  const booking = await Booking.findById(bookingId).populate('room_id');
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.payment.status !== 'pending_verification') {
    res.status(400);
    throw new Error('This payment is not pending verification');
  }

  if (approved) {
    // Approve payment
    booking.status = 'confirmed';
    booking.payment_status = 'confirmed';
    booking.payment.status = 'paid';
    booking.payment.verifiedBy = managerId;
    booking.payment.verifiedAt = new Date();
    await booking.save();

    // Update room occupancy
    const room = await Room.findById(booking.room_id._id);
    if (room) {
      if (!room.occupants.includes(booking.student_id)) {
        room.occupants.push(booking.student_id);
        await room.save();
      }
    }

    // Update payment log
    await PaymentLog.findOneAndUpdate(
      { booking_id: bookingId, status: 'pending' },
      {
        status: 'success',
        verifiedBy: managerId,
        verifiedAt: new Date(),
        notes: notes || 'Manually verified and approved'
      }
    );

    res.status(200).json({
      success: true,
      message: 'Payment verified and booking confirmed',
      data: booking
    });
  } else {
    // Reject payment
    booking.payment.status = 'failed';
    booking.payment_status = 'failed';
    await booking.save();

    // Update payment log
    await PaymentLog.findOneAndUpdate(
      { booking_id: bookingId, status: 'pending' },
      {
        status: 'failed',
        verifiedBy: managerId,
        verifiedAt: new Date(),
        notes: notes || 'Payment verification rejected',
        errorMessage: 'Rejected by manager'
      }
    );

    res.status(200).json({
      success: true,
      message: 'Payment verification rejected',
      data: { reason: notes }
    });
  }
});

// @desc    Get payment history for a booking
// @route   GET /api/v1/payments/booking/:bookingId/history
// @access  Private
export const getPaymentHistory = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;

  const booking = await Booking.findById(bookingId);
  
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Verify access
  if (req.user.role === 'student' && booking.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Unauthorized access');
  }

  const paymentLogs = await PaymentLog.find({ booking_id: bookingId })
    .populate('verifiedBy', 'name email')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: {
      booking: booking,
      paymentHistory: paymentLogs
    }
  });
});

// @desc    Get pending payment verifications (manager/admin)
// @route   GET /api/v1/payments/pending-verifications
// @access  Private (Manager/Admin)
export const getPendingVerifications = asyncHandler(async (req, res) => {
  const { hostelId } = req.query;
  
  let query = {
    payment_status: 'pending_verification'
  };

  if (hostelId) {
    query.hostel_id = hostelId;
  }

  const pendingBookings = await Booking.find(query)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: pendingBookings.length,
    data: pendingBookings
  });
});

export default {
  initiatePayment,
  handleStripeWebhook,
  uploadReceipt,
  verifyPayment,
  getPaymentHistory,
  getPendingVerifications
};
