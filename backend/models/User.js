import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import mongoosePaginate from 'mongoose-paginate-v2';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false // Don't include password in queries by default
  },
  role: {
    type: String,
    enum: ['student', 'manager', 'admin'],
    default: 'student'
  },
  gender: {
    type: String,
    enum: ['male', 'female'],
    trim: true
  },
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    default: null
  },
  room_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    default: null
  },
  contact: {
    phone: {
      type: String,
      trim: true,
      validate: {
        validator: function(v) {
          // Allow various phone formats:
          // Ghana: 0241234567, +233241234567, 024-123-4567
          // International: +1234567890
          // Remove spaces, dashes, parentheses for validation
          if (!v || v === '') return true; // Optional field
          const cleaned = v.replace(/[\s\-\(\)]/g, '');
          return /^[\+]?[0-9]{10,15}$/.test(cleaned);
        },
        message: 'Please enter a valid phone number (10-15 digits, can include +, spaces, dashes)'
      }
    },
    address: {
      type: String,
      trim: true,
      maxlength: [200, 'Address cannot exceed 200 characters']
    }
  },
  profile_image: {
    type: String,
    default: null
  },
  is_active: {
    type: Boolean,
    default: true
  },
  last_login: {
    type: Date,
    default: null
  },
  shareContact: {
    type: Boolean,
    default: false // Privacy-first: opt-in only
  },
  contactVisibility: {
    type: String,
    enum: ['managers_only', 'roommates', 'everyone'],
    default: 'managers_only'
  },
  resetPasswordToken: {
    type: String,
    default: null
  },
  resetPasswordExpires: {
    type: Date,
    default: null
  },
  // Email verification
  emailVerificationToken: {
    type: String,
    default: null
  },
  emailVerificationExpires: {
    type: Date,
    default: null
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  emailVerifiedAt: {
    type: Date,
    default: null
  },
  // Onboarding progress (for managers)
  onboarding: {
    completed: {
      type: Boolean,
      default: false
    },
      currentStep: {
        type: Number,
        default: 0,
        enum: [0, 1, 2, 3, 4, 5] // 0=not started, 1=email, 2=personal, 3=hostel, 4=payment, 5=approved
      },
      steps: {
        emailVerified: { type: Boolean, default: false },
        personalInfoComplete: { type: Boolean, default: false },
        hostelInfoComplete: { type: Boolean, default: false },
        paymentSetupComplete: { type: Boolean, default: false },
        phoneVerified: { type: Boolean, default: false }
      },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  // Personal information (for managers)
  personalInfo: {
    nationalIdType: {
      type: String,
      enum: ['Ghana Card', 'Passport', 'Driver License', 'Voter ID'],
      default: null
    },
    nationalIdNumber: {
      type: String,
      trim: true,
      default: null
    },
    dateOfBirth: {
      type: Date,
      default: null
    },
    phoneVerified: {
      type: Boolean,
      default: false
    },
    phoneVerificationCode: {
      type: String,
      default: null
    },
    phoneVerificationExpires: {
      type: Date,
      default: null
    }
  },
  // Document verification
  documents: {
    nationalIdFront: {
      url: { type: String, default: null },
      filename: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      verified: { type: Boolean, default: false }
    },
    nationalIdBack: {
      url: { type: String, default: null },
      filename: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      verified: { type: Boolean, default: false }
    },
    passportPhoto: {
      url: { type: String, default: null },
      filename: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      verified: { type: Boolean, default: false }
    },
    proofOfOwnership: {
      url: { type: String, default: null },
      filename: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      verified: { type: Boolean, default: false }
    }
  },
  // Approval status
  approvalStatus: {
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'auto_approved'],
      default: 'pending'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    },
    rejectionReason: {
      type: String,
      default: null
    },
    autoApproved: {
      type: Boolean,
      default: false
    },
    autoApprovedAt: {
      type: Date,
      default: null
    }
  },
  // Paystack integration (optional)
  paystack: {
    usePaystack: {
      type: Boolean,
      default: false
    },
    subaccountCode: {
      type: String,
      default: null,
      trim: true
    },
    subaccountId: {
      type: String,
      default: null,
      trim: true
    },
    verified: {
      type: Boolean,
      default: false
    },
    verifiedAt: {
      type: Date,
      default: null
    }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  return user;
};

// Add pagination plugin (used by admin users endpoint)
userSchema.plugin(mongoosePaginate);

export default mongoose.model('User', userSchema);
