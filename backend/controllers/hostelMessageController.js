import asyncHandler from 'express-async-handler';
import HostelMessage from '../models/HostelMessage.js';
import User from '../models/User.js';

// @desc    Send a message in hostel
// @route   POST /api/v1/hostels/:hostelId/messages
// @access  Private (Student/Manager)
export const sendMessage = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { to, content, message_type } = req.body;

  // Generate conversation ID
  const conversationId = to 
    ? HostelMessage.getConversationId(req.user.id, to)
    : null;

  const message = await HostelMessage.create({
    hostel_id: hostelId,
    from: req.user.id,
    to: to || null,
    content,
    message_type: message_type || 'text',
    conversation_id: conversationId
  });

  const populatedMessage = await HostelMessage.findById(message._id)
    .populate('from', 'name email profile_image role')
    .populate('to', 'name email profile_image role');

  res.status(201).json({
    success: true,
    message: 'Message sent successfully',
    data: populatedMessage
  });
});

// @desc    Get messages for a hostel (conversation between two users)
// @route   GET /api/v1/hostels/:hostelId/messages
// @access  Private (Student/Manager)
export const getMessages = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { with: withUserId, page = 1, limit = 50 } = req.query;

  let query = { hostel_id: hostelId, is_deleted: false };

  if (withUserId) {
    // Get conversation between current user and specified user
    const conversationId = HostelMessage.getConversationId(req.user.id, withUserId);
    query.conversation_id = conversationId;
  } else {
    // Get all messages where user is sender or receiver
    query.$or = [
      { from: req.user.id },
      { to: req.user.id },
      { to: null } // Broadcast messages
    ];
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'from', select: 'name email profile_image role' },
      { path: 'to', select: 'name email profile_image role' }
    ]
  };

  const messages = await HostelMessage.paginate(query, options);

  res.status(200).json({
    success: true,
    data: messages
  });
});

// @desc    Get conversations list (users with whom current user has chatted)
// @route   GET /api/v1/hostels/:hostelId/messages/conversations
// @access  Private (Student/Manager)
export const getConversations = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const userId = req.user.id;

  // Get all unique conversation partners
  const conversations = await HostelMessage.aggregate([
    {
      $match: {
        hostel_id: mongoose.Types.ObjectId(hostelId),
        is_deleted: false,
        $or: [
          { from: mongoose.Types.ObjectId(userId) },
          { to: mongoose.Types.ObjectId(userId) }
        ]
      }
    },
    {
      $sort: { createdAt: -1 }
    },
    {
      $group: {
        _id: '$conversation_id',
        lastMessage: { $first: '$$ROOT' },
        unreadCount: {
          $sum: {
            $cond: [
              { $and: [
                { $eq: ['$to', mongoose.Types.ObjectId(userId)] },
                { $eq: ['$is_read', false] }
              ]},
              1,
              0
            ]
          }
        }
      }
    }
  ]);

  // Populate user details
  const populatedConversations = await HostelMessage.populate(conversations, {
    path: 'lastMessage.from lastMessage.to',
    select: 'name email profile_image role'
  });

  res.status(200).json({
    success: true,
    data: populatedConversations
  });
});

// @desc    Mark message as read
// @route   PATCH /api/v1/hostels/:hostelId/messages/:messageId/read
// @access  Private (Student/Manager)
export const markMessageAsRead = asyncHandler(async (req, res) => {
  const { hostelId, messageId } = req.params;

  const message = await HostelMessage.findOne({
    _id: messageId,
    hostel_id: hostelId,
    to: req.user.id
  });

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  await message.markAsRead();

  res.status(200).json({
    success: true,
    message: 'Message marked as read'
  });
});

// @desc    Mark all messages in a conversation as read
// @route   PATCH /api/v1/hostels/:hostelId/messages/conversation/:userId/read
// @access  Private (Student/Manager)
export const markConversationAsRead = asyncHandler(async (req, res) => {
  const { hostelId, userId } = req.params;

  const conversationId = HostelMessage.getConversationId(req.user.id, userId);

  await HostelMessage.updateMany(
    {
      hostel_id: hostelId,
      conversation_id: conversationId,
      to: req.user.id,
      is_read: false
    },
    {
      is_read: true,
      read_at: new Date()
    }
  );

  res.status(200).json({
    success: true,
    message: 'Conversation marked as read'
  });
});

// @desc    Delete a message
// @route   DELETE /api/v1/hostels/:hostelId/messages/:messageId
// @access  Private (Sender only)
export const deleteMessage = asyncHandler(async (req, res) => {
  const { hostelId, messageId } = req.params;

  const message = await HostelMessage.findOne({
    _id: messageId,
    hostel_id: hostelId,
    from: req.user.id
  });

  if (!message) {
    res.status(404);
    throw new Error('Message not found or unauthorized');
  }

  message.is_deleted = true;
  await message.save();

  res.status(200).json({
    success: true,
    message: 'Message deleted successfully'
  });
});

export default {
  sendMessage,
  getMessages,
  getConversations,
  markMessageAsRead,
  markConversationAsRead,
  deleteMessage
};

