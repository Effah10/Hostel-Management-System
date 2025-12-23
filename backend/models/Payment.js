import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const paymentSchema = new mongoose.Schema({
  booking_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: [true, 'Booking ID is required'],
    index: true
  },
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student ID is required']
  },
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel ID is required']
  },
  manager_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Manager ID is required']
  },
  room_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: [true, 'Room ID is required']
  },
  // Payment method: 'paystack' or 'manual'
  payment_method: {
    type: String,
    enum: ['paystack', 'manual'],
    required: [true, 'Payment method is required']
  },
  // Paystack transaction details
  paystack_reference: {
    type: String,
    trim: true,
    uppercase: true,
    sparse: true,
    index: true
  },
  paystack_transaction_id: {
    type: String,
    trim: true,
    sparse: true
  },
  paystack_authorization_code: {
    type: String,
    trim: true,
    sparse: true
  },
  paystack_subaccount_code: {
    type: String,
    trim: true,
    uppercase: true,
    sparse: true
  },
  // Amount details
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  currency: {
    type: String,
    enum: ['GHS', 'USD'],
    default: 'GHS'
  },
  // Payment status
  status: {
    type: String,
    enum: ['pending', 'success', 'failed', 'cancelled', 'refunded'],
    default: 'pending',
    index: true
  },
  // Paystack response data (for debugging/audit)
  paystack_response: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  // Payment verification
  verified: {
    type: Boolean,
    default: false
  },
  verified_at: {
    type: Date,
    default: null
  },
  verified_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  // Failure reason (if payment failed)
  failure_reason: {
    type: String,
    trim: true,
    default: null
  },
  // Refund information
  refunded: {
    type: Boolean,
    default: false
  },
  refunded_at: {
    type: Date,
    default: null
  },
  refund_amount: {
    type: Number,
    default: 0,
    min: [0, 'Refund amount cannot be negative']
  },
  refund_reason: {
    type: String,
    trim: true,
    default: null
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
paymentSchema.index({ student_id: 1, createdAt: -1 });
paymentSchema.index({ manager_id: 1, createdAt: -1 });
paymentSchema.index({ hostel_id: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ paystack_reference: 1 }, { unique: true, sparse: true });

// Add pagination plugin
paymentSchema.plugin(mongoosePaginate);

export default mongoose.model('Payment', paymentSchema);
