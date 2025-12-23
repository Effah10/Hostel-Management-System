import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const messageSchema = new mongoose.Schema({
  sender_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender reference is required']
  },
  receiver_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // null for group messages
  },
  chat_room: {
    type: String,
    required: [true, 'Chat room is required'],
    trim: true
  },
  message_type: {
    type: String,
    enum: ['text', 'image', 'file', 'system'],
    default: 'text'
  },
  content: {
    text: {
      type: String,
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters']
    },
    attachments: [{
      url: {
        type: String,
        required: true
      },
      filename: {
        type: String,
        required: true,
        trim: true
      },
      size: {
        type: Number,
        min: 0
      },
      mime_type: {
        type: String,
        required: true
      }
    }]
  },
  is_read: {
    type: Boolean,
    default: false
  },
  read_at: {
    type: Date,
    default: null
  },
  edited: {
    type: Boolean,
    default: false
  },
  edited_at: {
    type: Date,
    default: null
  },
  deleted: {
    type: Boolean,
    default: false
  },
  deleted_at: {
    type: Date,
    default: null
  },
  reply_to: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null
  },
  reactions: [{
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    emoji: {
      type: String,
      required: true,
      maxlength: [10, 'Emoji cannot exceed 10 characters']
    }
  }],
  metadata: {
    device_info: {
      type: String,
      trim: true
    },
    ip_address: {
      type: String,
      trim: true
    }
  }
}, {
  timestamps: true
});

// Index for efficient queries
messageSchema.index({ chat_room: 1, createdAt: -1 });
messageSchema.index({ sender_id: 1, createdAt: -1 });
messageSchema.index({ receiver_id: 1, is_read: 1 });
messageSchema.index({ createdAt: -1 });

// Virtual for message age in minutes
messageSchema.virtual('age_minutes').get(function() {
  return Math.floor((new Date() - this.createdAt) / (1000 * 60));
});

// Virtual for reaction count by emoji
messageSchema.virtual('reaction_summary').get(function() {
  const summary = {};
  this.reactions.forEach(reaction => {
    if (summary[reaction.emoji]) {
      summary[reaction.emoji]++;
    } else {
      summary[reaction.emoji] = 1;
    }
  });
  return summary;
});

// Add pagination plugin
messageSchema.plugin(mongoosePaginate);

export default mongoose.model('Message', messageSchema);
