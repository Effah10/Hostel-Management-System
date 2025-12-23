import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const bookingSchema = new mongoose.Schema({
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student reference is required']
  },
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel reference is required']
  },
  room_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: [true, 'Room reference is required']
  },
  status: {
    type: String,
    enum: ['pending', 'awaiting_confirmation', 'confirmed', 'approved', 'rejected', 'cancelled', 'expired', 'completed'],
    default: 'pending'
  },
  reference_code: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
    uppercase: true
  },
  receipt_file: {
    url: {
      type: String,
      trim: true
    },
    filename: {
      type: String,
      trim: true
    },
    uploaded_at: {
      type: Date,
      default: null
    }
  },
  receipt_note: {
    type: String,
    trim: true,
    maxlength: [500, 'Receipt note cannot exceed 500 characters']
  },
  payment_status: {
    type: String,
    enum: ['pending', 'paid', 'partial', 'failed', 'refunded', 'confirmed', 'pending_verification'],
    default: 'pending'
  },
  expiresAt: {
    type: Date,
    required: false,
    index: true // For efficient expiry queries
  },
  booking_expiry: {
    type: Date,
    default: null
  },
  booking_dates: {
    check_in: {
      type: Date,
      required: [true, 'Check-in date is required']
    },
    check_out: {
      type: Date,
      required: [true, 'Check-out date is required']
    },
    duration_semesters: {
      type: Number,
      required: [true, 'Duration is required'],
      min: [1, 'Minimum booking duration is 1 semester']
    }
  },
  pricing: {
    semester_rate: {
      type: Number,
      default: 0,
      min: [0, 'Rate cannot be negative']
    },
    yearly_rate: {
      type: Number,
      default: 0,
      min: [0, 'Rate cannot be negative']
    },
    total_amount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [0, 'Amount cannot be negative']
    },
    security_deposit: {
      type: Number,
      default: 0,
      min: [0, 'Deposit cannot be negative']
    }
  },
  payment_details: {
    method: {
      type: String,
      enum: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'stripe', 'paystack', 'manual'],
      default: null
    },
    transaction_id: {
      type: String,
      trim: true
    },
    payment_date: {
      type: Date,
      default: null
    },
    due_date: {
      type: Date,
      required: false
    }
  },
  payment: {
    method: {
      type: String,
      enum: ['stripe', 'paystack', 'manual', 'cash'],
      default: null
    },
    providerPaymentId: {
      type: String,
      trim: true
    },
    amount: {
      type: Number,
      min: [0, 'Payment amount cannot be negative']
    },
    status: {
      type: String,
      enum: ['unpaid', 'paid', 'pending_verification', 'failed'],
      default: 'unpaid'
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
    }
  },
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  documents: [{
    type: {
      type: String,
      required: true,
      enum: ['id_proof', 'address_proof', 'student_id', 'parent_consent', 'other']
    },
    url: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    }
  }],
  special_requests: {
    type: String,
    trim: true,
    maxlength: [500, 'Special requests cannot exceed 500 characters']
  },
  approved_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  approval_date: {
    type: Date,
    default: null
  },
  rejection_reason: {
    type: String,
    trim: true,
    maxlength: [200, 'Rejection reason cannot exceed 200 characters']
  },
  cancellation_reason: {
    type: String,
    trim: true,
    maxlength: [200, 'Cancellation reason cannot exceed 200 characters']
  },
  cancellation_date: {
    type: Date,
    default: null
  },
  refund_amount: {
    type: Number,
    default: 0,
    min: [0, 'Refund amount cannot be negative']
  },
  receiptUrl: {
    type: String,
    trim: true,
    default: null
  }
}, {
  timestamps: true
});

// Index for efficient queries
bookingSchema.index({ student_id: 1, status: 1 });
bookingSchema.index({ hostel_id: 1, status: 1 });
bookingSchema.index({ room_id: 1, status: 1 });
bookingSchema.index({ 'booking_dates.check_in': 1, 'booking_dates.check_out': 1 });
bookingSchema.index({ expiresAt: 1, status: 1 }); // For expiry worker
bookingSchema.index({ 'payment.status': 1 });

// Virtual for booking duration in days
bookingSchema.virtual('duration_days').get(function() {
  if (this.booking_dates.check_in && this.booking_dates.check_out) {
    return Math.ceil((this.booking_dates.check_out - this.booking_dates.check_in) / (1000 * 60 * 60 * 24));
  }
  return 0;
});

// Virtual for days until check-in
bookingSchema.virtual('days_until_checkin').get(function() {
  if (this.booking_dates.check_in) {
    return Math.ceil((this.booking_dates.check_in - new Date()) / (1000 * 60 * 60 * 24));
  }
  return null;
});

// Virtual for checking if booking has expired
bookingSchema.virtual('isExpired').get(function() {
  if (this.expiresAt && this.status === 'pending') {
    return new Date() > this.expiresAt;
  }
  return false;
});

// Method to check if student can book (no active pending/confirmed bookings)
bookingSchema.statics.canStudentBook = async function(studentId) {
  const activeBooking = await this.findOne({
    student_id: studentId,
    status: { $in: ['pending', 'confirmed', 'approved'] }
  });
  return !activeBooking;
};

// Add pagination plugin
bookingSchema.plugin(mongoosePaginate);

export default mongoose.model('Booking', bookingSchema);
