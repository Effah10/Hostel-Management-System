import asyncHandler from 'express-async-handler';
import Message from '../models/Message.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';

// @desc    Send message
// @route   POST /api/messages
// @access  Private
export const sendMessage = asyncHandler(async (req, res) => {
  const {
    receiver_id,
    chat_room,
    message_type = 'text',
    content,
    reply_to
  } = req.body;

  // Validate message content
  if (message_type === 'text' && (!content.text || content.text.trim().length === 0)) {
    res.status(400);
    throw new Error('Message content is required');
  }

  // Check if receiver exists (for direct messages)
  if (receiver_id) {
    const receiver = await User.findById(receiver_id);
    if (!receiver) {
      res.status(404);
      throw new Error('Receiver not found');
    }
  }

  // Check if reply message exists
  if (reply_to) {
    const replyMessage = await Message.findById(reply_to);
    if (!replyMessage) {
      res.status(404);
      throw new Error('Reply message not found');
    }
  }

  const message = await Message.create({
    sender_id: req.user.id,
    receiver_id,
    chat_room,
    message_type,
    content,
    reply_to,
    metadata: {
      device_info: req.headers['user-agent'],
      ip_address: req.ip
    }
  });

  const populatedMessage = await Message.findById(message._id)
    .populate('sender_id', 'name email profile_image')
    .populate('receiver_id', 'name email profile_image')
    .populate('reply_to', 'content.text sender_id')
    .populate('reply_to.sender_id', 'name');

  // Create notification for receiver (if not group message)
  if (receiver_id) {
    await Notification.create({
      user_id: receiver_id,
      type: 'message',
      title: 'New Message',
      content: `You have a new message from ${req.user.name}`,
      priority: 'medium',
      category: 'info',
      related_entity: {
        type: 'message',
        id: message._id
      },
      action_url: `/messages/${chat_room}`,
      action_text: 'View Message'
    });
  }

  res.status(201).json({
    success: true,
    message: 'Message sent successfully',
    data: populatedMessage
  });
});

// @desc    Get messages for a chat room
// @route   GET /api/messages/:chatRoom
// @access  Private
export const getMessages = asyncHandler(async (req, res) => {
  const { chatRoom } = req.params;
  const { page = 1, limit = 50, before } = req.query;

  const query = {
    chat_room: chatRoom,
    deleted: false
  };

  // Pagination with cursor-based approach
  if (before) {
    const beforeMessage = await Message.findById(before);
    if (beforeMessage) {
      query.createdAt = { $lt: beforeMessage.createdAt };
    }
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'sender_id', select: 'name email profile_image' },
      { path: 'receiver_id', select: 'name email profile_image' },
      { path: 'reply_to', select: 'content.text sender_id' },
      { path: 'reply_to.sender_id', select: 'name' }
    ]
  };

  const messages = await Message.paginate(query, options);

  res.json({
    success: true,
    data: messages
  });
});

// @desc    Get chat rooms for user
// @route   GET /api/messages/rooms
// @access  Private
export const getChatRooms = asyncHandler(async (req, res) => {
  const rooms = await Message.aggregate([
    {
      $match: {
        $or: [
          { sender_id: req.user._id },
          { receiver_id: req.user._id }
        ],
        deleted: false
      }
    },
    {
      $group: {
        _id: '$chat_room',
        last_message: { $last: '$$ROOT' },
        unread_count: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$sender_id', req.user._id] },
                  { $eq: ['$is_read', false] }
                ]
              },
              1,
              0
            ]
          }
        }
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: 'last_message.sender_id',
        foreignField: '_id',
        as: 'sender'
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: 'last_message.receiver_id',
        foreignField: '_id',
        as: 'receiver'
      }
    },
    {
      $sort: { 'last_message.createdAt': -1 }
    }
  ]);

  res.json({
    success: true,
    data: rooms
  });
});

// @desc    Mark messages as read
// @route   PUT /api/messages/:chatRoom/read
// @access  Private
export const markAsRead = asyncHandler(async (req, res) => {
  const { chatRoom } = req.params;

  await Message.updateMany(
    {
      chat_room: chatRoom,
      receiver_id: req.user._id,
      is_read: false
    },
    {
      is_read: true,
      read_at: new Date()
    }
  );

  res.json({
    success: true,
    message: 'Messages marked as read'
  });
});

// @desc    Edit message
// @route   PUT /api/messages/:id
// @access  Private (Sender only)
export const editMessage = asyncHandler(async (req, res) => {
  const { content } = req.body;

  const message = await Message.findById(req.params.id);

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  // Check authorization
  if (message.sender_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to edit this message');
  }

  // Check if message is too old to edit (24 hours)
  const messageAge = Date.now() - message.createdAt.getTime();
  if (messageAge > 24 * 60 * 60 * 1000) {
    res.status(400);
    throw new Error('Message is too old to edit');
  }

  message.content = content;
  message.edited = true;
  message.edited_at = new Date();

  await message.save();

  const updatedMessage = await Message.findById(message._id)
    .populate('sender_id', 'name email profile_image')
    .populate('receiver_id', 'name email profile_image');

  res.json({
    success: true,
    message: 'Message edited successfully',
    data: updatedMessage
  });
});

// @desc    Delete message
// @route   DELETE /api/messages/:id
// @access  Private (Sender only)
export const deleteMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  // Check authorization
  if (message.sender_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this message');
  }

  // Soft delete
  message.deleted = true;
  message.deleted_at = new Date();
  await message.save();

  res.json({
    success: true,
    message: 'Message deleted successfully'
  });
});

// @desc    Delete conversation (all messages in a chatRoom)
// @route   DELETE /api/messages/conversation/:chatRoom
// @access  Private
export const deleteConversation = asyncHandler(async (req, res) => {
  const { chatRoom } = req.params;
  const userId = req.user.id || req.user._id;

  if (!chatRoom) {
    res.status(400);
    throw new Error('Chat room is required');
  }

  // Find all messages in this conversation
  const messages = await Message.find({
    chat_room: chatRoom,
    deleted: false
  });

  if (messages.length === 0) {
    // Return success even if no messages found (conversation might already be deleted)
    return res.json({
      success: true,
      message: 'Conversation deleted successfully',
      data: {
        deletedCount: 0
      }
    });
  }

  // Verify user is a participant in this conversation
  const isParticipant = messages.some(msg => 
    msg.sender_id.toString() === userId || 
    msg.receiver_id?.toString() === userId
  );

  if (!isParticipant) {
    res.status(403);
    throw new Error('Not authorized to delete this conversation');
  }

  // Soft delete ALL messages in the conversation (not just where user is participant)
  const result = await Message.updateMany(
    {
      chat_room: chatRoom,
      deleted: false
    },
    {
      deleted: true,
      deleted_at: new Date()
    }
  );

  res.json({
    success: true,
    message: 'Conversation deleted successfully',
    data: {
      deletedCount: result.modifiedCount || messages.length
    }
  });
});

// @desc    Add reaction to message
// @route   POST /api/messages/:id/reaction
// @access  Private
export const addReaction = asyncHandler(async (req, res) => {
  const { emoji } = req.body;

  const message = await Message.findById(req.params.id);

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  // Remove existing reaction from this user
  message.reactions = message.reactions.filter(
    reaction => reaction.user_id.toString() !== req.user.id
  );

  // Add new reaction
  message.reactions.push({
    user_id: req.user.id,
    emoji
  });

  await message.save();

  res.json({
    success: true,
    message: 'Reaction added successfully',
    data: {
      reactions: message.reactions,
      reaction_summary: message.reaction_summary
    }
  });
});

// @desc    Remove reaction from message
// @route   DELETE /api/messages/:id/reaction
// @access  Private
export const removeReaction = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  // Remove user's reaction
  message.reactions = message.reactions.filter(
    reaction => reaction.user_id.toString() !== req.user.id
  );

  await message.save();

  res.json({
    success: true,
    message: 'Reaction removed successfully',
    data: {
      reactions: message.reactions,
      reaction_summary: message.reaction_summary
    }
  });
});

// @desc    Get all messages for current user
// @route   GET /api/messages
// @access  Private
export const getAllMessages = asyncHandler(async (req, res) => {
  // Use req.user.id or req.user._id (handle both formats)
  const userId = req.user.id || req.user._id;
  
  if (!userId) {
    res.status(400);
    throw new Error('User ID not found in request');
  }

  const query = {
    $or: [
      { sender_id: userId },
      { receiver_id: userId }
    ],
    deleted: false
  };

  const options = {
    page: 1,
    limit: 1000,
    sort: { createdAt: -1 },
    populate: [
      { path: 'sender_id', select: 'name email profile_image role' },
      { path: 'receiver_id', select: 'name email profile_image role' }
    ]
  };

  try {
    const messages = await Message.paginate(query, options);

    res.json({
      success: true,
      data: messages
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500);
    throw new Error('Failed to fetch messages: ' + error.message);
  }
});

// @desc    Get message statistics
// @route   GET /api/messages/stats
// @access  Private
export const getMessageStats = asyncHandler(async (req, res) => {
  const [
    totalMessages,
    unreadMessages,
    todayMessages
  ] = await Promise.all([
    Message.countDocuments({
      $or: [
        { sender_id: req.user._id },
        { receiver_id: req.user._id }
      ],
      deleted: false
    }),
    Message.countDocuments({
      receiver_id: req.user._id,
      is_read: false,
      deleted: false
    }),
    Message.countDocuments({
      $or: [
        { sender_id: req.user._id },
        { receiver_id: req.user._id }
      ],
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      },
      deleted: false
    })
  ]);

  res.json({
    success: true,
    data: {
      total_messages: totalMessages,
      unread_messages: unreadMessages,
      today_messages: todayMessages
    }
  });
});
