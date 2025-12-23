import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const hostelMessageSchema = new mongoose.Schema({
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel reference is required'],
    index: true
  },
  from: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender reference is required']
  },
  to: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // null means broadcast to all hostel members
  },
  content: {
    type: String,
    required: [true, 'Message content is required'],
    trim: true,
    minlength: [1, 'Message cannot be empty'],
    maxlength: [1000, 'Message cannot exceed 1000 characters']
  },
  message_type: {
    type: String,
    enum: ['text', 'image', 'file', 'system'],
    default: 'text'
  },
  attachments: [{
    filename: String,
    url: String,
    type: String
  }],
  is_read: {
    type: Boolean,
    default: false
  },
  read_at: {
    type: Date,
    default: null
  },
  conversation_id: {
    type: String,
    index: true // For grouping messages in conversations
  },
  is_deleted: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
hostelMessageSchema.index({ hostel_id: 1, createdAt: -1 });
hostelMessageSchema.index({ from: 1, to: 1, hostel_id: 1 });
hostelMessageSchema.index({ conversation_id: 1, createdAt: 1 });
hostelMessageSchema.index({ to: 1, is_read: 1 });

// Static method to generate conversation ID between two users
hostelMessageSchema.statics.getConversationId = function(user1Id, user2Id) {
  const ids = [user1Id.toString(), user2Id.toString()].sort();
  return `${ids[0]}_${ids[1]}`;
};

// Method to mark message as read
hostelMessageSchema.methods.markAsRead = function() {
  this.is_read = true;
  this.read_at = new Date();
  return this.save();
};

// Add pagination plugin
hostelMessageSchema.plugin(mongoosePaginate);

export default mongoose.model('HostelMessage', hostelMessageSchema);

