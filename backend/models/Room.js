import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const roomSchema = new mongoose.Schema({
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel reference is required']
  },
  room_number: {
    type: String,
    required: [true, 'Room number is required'],
    trim: true,
    maxlength: [20, 'Room number cannot exceed 20 characters']
  },
  type: {
    type: String,
    enum: ['single', 'double', 'triple', 'quad', 'dormitory'],
    required: [true, 'Room type is required']
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'mixed'],
    default: 'mixed'
  },
  capacity: {
    type: Number,
    required: [true, 'Room capacity is required'],
    min: [1, 'Room capacity must be at least 1'],
    max: [10, 'Room capacity cannot exceed 10']
  },
  price: {
    semester: {
      type: Number,
      required: [true, 'Semester price is required'],
      min: [0, 'Price cannot be negative']
    },
    yearly: {
      type: Number,
      required: [true, 'Yearly price is required'],
      min: [0, 'Price cannot be negative']
    }
  },
  occupants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  available_slots: {
    type: Number,
    required: true,
    min: [0, 'Available slots cannot be negative']
  },
  amenities: [{
    name: {
      type: String,
      required: true,
      trim: true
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
  block: {
    type: String,
    trim: true,
    maxlength: [20, 'Block name cannot exceed 20 characters']
  },
  floor: {
    type: Number,
    required: [true, 'Floor number is required'],
    min: [0, 'Floor cannot be negative']
  },
  status: {
    type: String,
    enum: ['available', 'booked', 'partially_booked', 'maintenance', 'reserved'],
    default: 'available'
  },
  is_available: {
    type: Boolean,
    default: true
  },
  reservedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reservedUntil: {
    type: Date,
    default: null
  },
  maintenance_status: {
    type: String,
    enum: ['good', 'needs_repair', 'under_maintenance', 'out_of_order'],
    default: 'good'
  },
  last_cleaned: {
    type: Date,
    default: Date.now
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  }
}, {
  timestamps: true
});

// Compound index for unique room numbers per hostel
roomSchema.index({ hostel_id: 1, room_number: 1 }, { unique: true });

// Index for availability queries
roomSchema.index({ hostel_id: 1, is_available: 1 });
roomSchema.index({ type: 1, available_slots: 1 });

// Virtual for current occupancy
roomSchema.virtual('current_occupancy').get(function() {
  return this.occupants.length;
});

// Virtual for occupancy percentage
roomSchema.virtual('occupancy_percentage').get(function() {
  return this.capacity > 0 ? (this.occupants.length / this.capacity) * 100 : 0;
});

// Update available slots, is_available, and status when occupants change
roomSchema.pre('save', function(next) {
  this.available_slots = this.capacity - this.occupants.length;
  // Update is_available based on available_slots and maintenance_status
  this.is_available = this.available_slots > 0 && this.maintenance_status === 'good';
  
  // Update status based on occupancy and maintenance
  // Priority: reserved > maintenance > booked > partially_booked > available
  if (this.reservedBy && this.reservedUntil && new Date(this.reservedUntil) > new Date()) {
    // Room is reserved
    this.status = 'reserved';
  } else if (this.maintenance_status !== 'good') {
    // Room is under maintenance or needs repair
    this.status = 'maintenance';
  } else if (this.available_slots === 0) {
    // Room is fully booked (all slots occupied)
    this.status = 'booked';
  } else if (this.available_slots > 0 && this.available_slots < this.capacity) {
    // Room has some occupants but not all slots filled
    this.status = 'partially_booked';
  } else {
    // Room has all slots available (no occupants)
    this.status = 'available';
  }
  
  next();
});

// Add pagination plugin
roomSchema.plugin(mongoosePaginate);

export default mongoose.model('Room', roomSchema);
