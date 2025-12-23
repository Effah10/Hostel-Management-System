import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const issueSchema = new mongoose.Schema({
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
    default: null
  },
  title: {
    type: String,
    required: [true, 'Issue title is required'],
    trim: true,
    minlength: [5, 'Title must be at least 5 characters'],
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Issue description is required'],
    trim: true,
    minlength: [10, 'Description must be at least 10 characters'],
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  category: {
    type: String,
    enum: ['plumbing', 'electrical', 'furniture', 'cleaning', 'security', 'noise', 'other'],
    required: [true, 'Issue category is required']
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['open', 'in_progress', 'resolved', 'closed', 'cancelled'],
    default: 'open'
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    alt_text: {
      type: String,
      default: ''
    }
  }],
  assigned_to: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  assigned_date: {
    type: Date,
    default: null
  },
  resolution_notes: {
    type: String,
    trim: true,
    maxlength: [1000, 'Resolution notes cannot exceed 1000 characters']
  },
  resolved_date: {
    type: Date,
    default: null
  },
  estimated_cost: {
    type: Number,
    default: 0,
    min: [0, 'Cost cannot be negative']
  },
  actual_cost: {
    type: Number,
    default: 0,
    min: [0, 'Cost cannot be negative']
  },
  feedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [500, 'Feedback comment cannot exceed 500 characters']
    }
  },
  follow_up_required: {
    type: Boolean,
    default: false
  },
  follow_up_date: {
    type: Date,
    default: null
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  location_details: {
    building: {
      type: String,
      trim: true
    },
    floor: {
      type: Number
    },
    specific_location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location details cannot exceed 100 characters']
    }
  }
}, {
  timestamps: true
});

// Index for efficient queries
issueSchema.index({ student_id: 1, status: 1 });
issueSchema.index({ hostel_id: 1, status: 1 });
issueSchema.index({ assigned_to: 1, status: 1 });
issueSchema.index({ category: 1, priority: 1 });
issueSchema.index({ createdAt: -1 });

// Virtual for days since creation
issueSchema.virtual('days_open').get(function() {
  return Math.ceil((new Date() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Virtual for resolution time
issueSchema.virtual('resolution_time_hours').get(function() {
  if (this.resolved_date && this.createdAt) {
    return Math.ceil((this.resolved_date - this.createdAt) / (1000 * 60 * 60));
  }
  return null;
});

// Add pagination plugin
issueSchema.plugin(mongoosePaginate);

export default mongoose.model('Issue', issueSchema);
