import mongoose from 'mongoose';

const paymentLogSchema = new mongoose.Schema({
  booking_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: [true, 'Booking reference is required'],
    index: true
  },
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student reference is required']
  },
  provider: {
    type: String,
    enum: ['stripe', 'paystack', 'manual', 'cash'],
    required: [true, 'Payment provider is required']
  },
  providerPaymentId: {
    type: String,
    trim: true
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  currency: {
    type: String,
    default: 'GHS', // Ghana Cedis
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'success', 'failed', 'cancelled', 'refunded'],
    default: 'pending',
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['card', 'mobile_money', 'bank_transfer', 'cash', 'manual_receipt'],
    trim: true
  },
  providerPayload: {
    type: mongoose.Schema.Types.Mixed, // Store raw provider response for debugging
    default: {}
  },
  webhookData: {
    type: mongoose.Schema.Types.Mixed, // Store webhook payload
    default: null
  },
  errorMessage: {
    type: String,
    trim: true
  },
  receiptUrl: {
    type: String,
    trim: true
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  verifiedAt: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
paymentLogSchema.index({ booking_id: 1, createdAt: -1 });
paymentLogSchema.index({ student_id: 1, createdAt: -1 });
paymentLogSchema.index({ status: 1, createdAt: -1 });
paymentLogSchema.index({ providerPaymentId: 1 });

export default mongoose.model('PaymentLog', paymentLogSchema);


