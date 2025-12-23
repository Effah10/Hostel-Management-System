import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const hostelIssueSchema = new mongoose.Schema({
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
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'resolved', 'closed'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  category: {
    type: String,
    enum: ['electricity', 'plumbing', 'maintenance', 'cleanliness', 'security', 'other'],
    required: [true, 'Issue category is required']
  },
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel reference is required'],
    index: true
  },
  created_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  room_number: {
    type: String,
    trim: true
  },
  images: [{
    type: String
  }],
  manager_notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Manager notes cannot exceed 500 characters']
  },
  resolved_at: {
    type: Date,
    default: null
  },
  resolved_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
hostelIssueSchema.index({ hostel_id: 1, status: 1 });
hostelIssueSchema.index({ created_by: 1, hostel_id: 1 });
hostelIssueSchema.index({ createdAt: -1 });

// Add pagination plugin
hostelIssueSchema.plugin(mongoosePaginate);

export default mongoose.model('HostelIssue', hostelIssueSchema);

