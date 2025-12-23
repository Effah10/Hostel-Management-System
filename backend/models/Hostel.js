import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const hostelSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Hostel name is required'],
    trim: true,
    minlength: [2, 'Hostel name must be at least 2 characters'],
    maxlength: [100, 'Hostel name cannot exceed 100 characters']
  },
  location: {
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [200, 'Address cannot exceed 200 characters']
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [50, 'City name cannot exceed 50 characters']
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [50, 'State name cannot exceed 50 characters']
    },
    pincode: {
      type: String,
      required: false,  // Optional for Ghana
      trim: true,
      validate: {
        validator: function(v) {
          // Allow Ghana format (e.g., GA-123-4567) or general alphanumeric
          // Also allow empty string if not provided
          if (!v || v === '') return true;
          return /^[A-Za-z0-9\-\s]{3,20}$/.test(v);
        },
        message: 'Please enter a valid postal code'
      }
    },
    coordinates: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 }
    }
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  manager_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Manager is required']
  },
  totalRooms: {
    type: Number,
    required: [true, 'Total rooms count is required'],
    min: [1, 'Hostel must have at least 1 room']
  },
  associated_school: {
    type: String,
    trim: true,
    maxlength: [100, 'School name cannot exceed 100 characters']
  },
  use_semester_pricing: {
    type: Boolean,
    default: false
  },
  price_per_room: {
    semester: {
      type: Number,
      required: false,
      min: [0, 'Price cannot be negative'],
      default: 0
    },
    yearly: {
      type: Number,
      required: [true, 'Yearly price is required'],
      min: [0, 'Price cannot be negative']
    },
    currency: {
      type: String,
      enum: ['GHS', 'USD'],
      default: 'GHS'
    }
  },
  amenities: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    icon: {
      type: String,
      default: null
    },
    description: {
      type: String,
      trim: true
    }
  }],
  images: [{
    url: {
      type: String,
      required: true
    },
    alt_text: {
      type: String,
      default: ''
    },
    is_primary: {
      type: Boolean,
      default: false
    }
  }],
  rules: [{
    type: String,
    trim: true,
    maxlength: [200, 'Rule cannot exceed 200 characters']
  }],
  contact_info: {
    phone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
      validate: {
        validator: function(v) {
          // Allow various phone formats:
          // Ghana: 0241234567, +233241234567, 024-123-4567
          // International: +1234567890
          // Remove spaces, dashes, parentheses for validation
          const cleaned = v.replace(/[\s\-\(\)]/g, '');
          return /^[\+]?[0-9]{10,15}$/.test(cleaned);
        },
        message: 'Please enter a valid phone number (10-15 digits, can include +, spaces, dashes)'
      }
    },
    email: {
      type: String,
      required: [true, 'Contact email is required'],
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    }
  },
  payment_info: {
    bank_name: {
      type: String,
      trim: true,
      maxlength: [100, 'Bank name cannot exceed 100 characters']
    },
    account_name: {
      type: String,
      trim: true,
      maxlength: [100, 'Account name cannot exceed 100 characters']
    },
    account_number: {
      type: String,
      trim: true,
      maxlength: [30, 'Account number cannot exceed 30 characters']
    },
    mobile_money: {
      type: String,
      trim: true,
      maxlength: [30, 'Mobile money number cannot exceed 30 characters']
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: [300, 'Payment instructions cannot exceed 300 characters']
    }
  },
  // Paystack integration settings
  paystack_settings: {
    enable_online_payments: {
      type: Boolean,
      default: false
    },
    subaccount_code: {
      type: String,
      trim: true,
      uppercase: true,
      default: null
    },
    subaccount_business_name: {
      type: String,
      trim: true,
      default: null
    },
    subaccount_verified: {
      type: Boolean,
      default: false
    },
    subaccount_verified_at: {
      type: Date,
      default: null
    }
  },
  is_active: {
    type: Boolean,
    default: true
  },
  // Admin approval system
  approval_status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  approved_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  approved_at: {
    type: Date,
    default: null
  },
  rejection_reason: {
    type: String,
    trim: true,
    maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    default: null
  },
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    }
  }
}, {
  timestamps: true
});

// Index for location-based queries
hostelSchema.index({ 'location.coordinates': '2dsphere' });
hostelSchema.index({ 'location.city': 1 });
hostelSchema.index({ name: 'text', description: 'text' });

// Add pagination plugin
hostelSchema.plugin(mongoosePaginate);

export default mongoose.model('Hostel', hostelSchema);
