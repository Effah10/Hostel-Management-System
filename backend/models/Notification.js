import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const notificationSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  type: {
    type: String,
    enum: ['booking_update', 'payment_reminder', 'issue_update', 'message', 'announcement', 'system'],
    required: [true, 'Notification type is required']
  },
  title: {
    type: String,
    required: [true, 'Notification title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  content: {
    type: String,
    required: [true, 'Notification content is required'],
    trim: true,
    maxlength: [500, 'Content cannot exceed 500 characters']
  },
  read_status: {
    type: String,
    enum: ['unread', 'read'],
    default: 'unread'
  },
  read_at: {
    type: Date,
    default: null
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  category: {
    type: String,
    enum: ['info', 'warning', 'success', 'error'],
    default: 'info'
  },
  action_required: {
    type: Boolean,
    default: false
  },
  action_url: {
    type: String,
    trim: true,
    maxlength: [200, 'Action URL cannot exceed 200 characters']
  },
  action_text: {
    type: String,
    trim: true,
    maxlength: [50, 'Action text cannot exceed 50 characters']
  },
  related_entity: {
    type: {
      type: String,
      enum: ['booking', 'payment', 'issue', 'message', 'hostel', 'room']
    },
    id: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'related_entity.type'
    }
  },
  metadata: {
    source: {
      type: String,
      trim: true,
      maxlength: [50, 'Source cannot exceed 50 characters']
    },
    tags: [{
      type: String,
      trim: true,
      maxlength: [30, 'Tag cannot exceed 30 characters']
    }],
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    }
  },
  scheduled_for: {
    type: Date,
    default: null
  },
  expires_at: {
    type: Date,
    default: null
  },
  is_active: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
notificationSchema.index({ user_id: 1, read_status: 1 });
notificationSchema.index({ user_id: 1, createdAt: -1 });
notificationSchema.index({ type: 1, priority: 1 });
notificationSchema.index({ scheduled_for: 1, is_active: 1 });
notificationSchema.index({ expires_at: 1 });

// Virtual for notification age in hours
notificationSchema.virtual('age_hours').get(function() {
  return Math.floor((new Date() - this.createdAt) / (1000 * 60 * 60));
});

// Virtual for days until expiry
notificationSchema.virtual('days_until_expiry').get(function() {
  if (this.expires_at) {
    return Math.ceil((this.expires_at - new Date()) / (1000 * 60 * 60 * 24));
  }
  return null;
});

// Virtual for is expired
notificationSchema.virtual('is_expired').get(function() {
  return this.expires_at ? new Date() > this.expires_at : false;
});

// Add pagination plugin
notificationSchema.plugin(mongoosePaginate);

export default mongoose.model('Notification', notificationSchema);
