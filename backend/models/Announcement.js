import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const announcementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Announcement title is required'],
    trim: true,
    minlength: [5, 'Title must be at least 5 characters'],
    maxlength: [150, 'Title cannot exceed 150 characters']
  },
  content: {
    type: String,
    required: [true, 'Announcement content is required'],
    trim: true,
    minlength: [10, 'Content must be at least 10 characters'],
    maxlength: [2000, 'Content cannot exceed 2000 characters']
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
  priority: {
    type: String,
    enum: ['normal', 'important', 'urgent'],
    default: 'normal'
  },
  category: {
    type: String,
    enum: ['general', 'event', 'maintenance', 'payment', 'rule', 'emergency'],
    default: 'general'
  },
  expires_at: {
    type: Date,
    default: null
  },
  is_active: {
    type: Boolean,
    default: true
  },
  read_by: [{
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    read_at: {
      type: Date,
      default: Date.now
    }
  }],
  attachments: [{
    filename: String,
    url: String
  }]
}, {
  timestamps: true
});

// Indexes for efficient querying
announcementSchema.index({ hostel_id: 1, is_active: 1 });
announcementSchema.index({ createdAt: -1 });
announcementSchema.index({ priority: 1 });

// Virtual to check if announcement is expired
announcementSchema.virtual('is_expired').get(function() {
  if (!this.expires_at) return false;
  return this.expires_at < new Date();
});

// Method to mark announcement as read by a user
announcementSchema.methods.markAsRead = function(userId) {
  const alreadyRead = this.read_by.some(entry => entry.user_id.toString() === userId.toString());
  if (!alreadyRead) {
    this.read_by.push({ user_id: userId, read_at: new Date() });
  }
  return this.save();
};

// Add pagination plugin
announcementSchema.plugin(mongoosePaginate);

export default mongoose.model('Announcement', announcementSchema);

