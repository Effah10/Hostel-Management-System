import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';

// Socket.io authentication middleware
export const authenticateSocket = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
    const user = await User.findById(decoded.id);

    if (!user || !user.is_active) {
      return next(new Error('Authentication error: User not found or inactive'));
    }

    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
};

// Socket event handlers
export const handleSocketConnection = (io) => {
  return (socket) => {
    console.log(`User ${socket.user.name} connected with socket ID: ${socket.id}`);

    // Join user to their personal room
    socket.join(`user_${socket.userId}`);

    // Join user to hostel room if they belong to one
    if (socket.user.hostel_id) {
      socket.join(`hostel_${socket.user.hostel_id}`);
    }

    // Handle joining chat rooms
    socket.on('join_room', (roomId) => {
      socket.join(roomId);
      console.log(`User ${socket.user.name} joined room: ${roomId}`);
      
      // Mark messages as read when joining
      socket.to(roomId).emit('user_joined', {
        userId: socket.userId,
        userName: socket.user.name,
        timestamp: new Date()
      });
    });

    // Handle leaving chat rooms
    socket.on('leave_room', (roomId) => {
      socket.leave(roomId);
      console.log(`User ${socket.user.name} left room: ${roomId}`);
    });

    // Handle sending messages
    socket.on('send_message', async (data) => {
      try {
        const { chat_room, content, message_type = 'text', reply_to } = data;

        // Create message in database
        const message = await Message.create({
          sender_id: socket.userId,
          receiver_id: data.receiver_id || null,
          chat_room,
          message_type,
          content,
          reply_to,
          metadata: {
            device_info: socket.handshake.headers['user-agent'],
            ip_address: socket.handshake.address
          }
        });

        // Populate message with user details
        const populatedMessage = await Message.findById(message._id)
          .populate('sender_id', 'name email profile_image')
          .populate('receiver_id', 'name email profile_image');

        // Emit message to all users in the chat room
        io.to(chat_room).emit('new_message', populatedMessage);

        // Create notification for receiver if it's a direct message
        if (data.receiver_id) {
          await Notification.create({
            user_id: data.receiver_id,
            type: 'message',
            title: 'New Message',
            content: `You have a new message from ${socket.user.name}`,
            priority: 'medium',
            category: 'info',
            related_entity: {
              type: 'message',
              id: message._id
            },
            action_url: `/messages/${chat_room}`,
            action_text: 'View Message'
          });

          // Emit notification to receiver
          io.to(`user_${data.receiver_id}`).emit('new_notification', {
            type: 'message',
            title: 'New Message',
            content: `You have a new message from ${socket.user.name}`
          });
        }

      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      socket.to(data.chat_room).emit('user_typing', {
        userId: socket.userId,
        userName: socket.user.name,
        chat_room: data.chat_room
      });
    });

    socket.on('typing_stop', (data) => {
      socket.to(data.chat_room).emit('user_stopped_typing', {
        userId: socket.userId,
        userName: socket.user.name,
        chat_room: data.chat_room
      });
    });

    // Handle message reactions
    socket.on('add_reaction', async (data) => {
      try {
        const { message_id, emoji } = data;
        
        const message = await Message.findById(message_id);
        if (!message) {
          socket.emit('error', { message: 'Message not found' });
          return;
        }

        // Remove existing reaction from this user
        message.reactions = message.reactions.filter(
          reaction => reaction.user_id.toString() !== socket.userId
        );

        // Add new reaction
        message.reactions.push({
          user_id: socket.userId,
          emoji
        });

        await message.save();

        // Emit reaction to all users in the chat room
        io.to(message.chat_room).emit('reaction_added', {
          message_id,
          reaction: {
            user_id: socket.userId,
            user_name: socket.user.name,
            emoji
          },
          reaction_summary: message.reaction_summary
        });

      } catch (error) {
        console.error('Error adding reaction:', error);
        socket.emit('error', { message: 'Failed to add reaction' });
      }
    });

    // Handle booking updates (for managers/admins)
    socket.on('booking_update', (data) => {
      const { booking, hostel_id } = data;
      
      // Emit to hostel room
      io.to(`hostel_${hostel_id}`).emit('booking_status_changed', {
        booking,
        timestamp: new Date()
      });

      // Emit to specific student
      io.to(`user_${booking.student_id}`).emit('booking_update', {
        booking,
        message: `Your booking status has been updated to ${booking.status}`,
        timestamp: new Date()
      });
    });

    // Handle issue updates
    socket.on('issue_update', async (data) => {
      try {
        const { issue_id, status, assigned_to } = data;
        
        // Emit to hostel room
        if (data.hostel_id) {
          io.to(`hostel_${data.hostel_id}`).emit('issue_status_changed', {
            issue_id,
            status,
            assigned_to,
            timestamp: new Date()
          });
        }

        // Emit to assigned staff member
        if (assigned_to) {
          io.to(`user_${assigned_to}`).emit('issue_assigned', {
            issue_id,
            message: 'You have been assigned a new issue',
            timestamp: new Date()
          });
        }

      } catch (error) {
        console.error('Error handling issue update:', error);
      }
    });

    // Handle payment notifications
    socket.on('payment_update', (data) => {
      const { user_id, payment, status } = data;
      
      // Emit to specific user
      io.to(`user_${user_id}`).emit('payment_status_changed', {
        payment,
        status,
        message: `Your payment status has been updated to ${status}`,
        timestamp: new Date()
      });
    });

    // Handle system announcements
    socket.on('broadcast_announcement', async (data) => {
      try {
        // Only admins and managers can broadcast announcements
        if (!['admin', 'manager'].includes(socket.user.role)) {
          socket.emit('error', { message: 'Unauthorized to broadcast announcements' });
          return;
        }

        const { title, content, target_hostel_id, target_role } = data;

        // Create notification for targeted users
        const notificationQuery = {};
        if (target_hostel_id) notificationQuery.hostel_id = target_hostel_id;
        if (target_role) notificationQuery.role = target_role;

        const users = await User.find(notificationQuery);
        
        for (const user of users) {
          await Notification.create({
            user_id: user._id,
            type: 'announcement',
            title,
            content,
            priority: 'medium',
            category: 'info',
            action_required: false
          });

          // Emit to user's personal room
          io.to(`user_${user._id}`).emit('new_notification', {
            type: 'announcement',
            title,
            content,
            timestamp: new Date()
          });
        }

        // Emit to appropriate rooms
        if (target_hostel_id) {
          io.to(`hostel_${target_hostel_id}`).emit('announcement', {
            title,
            content,
            timestamp: new Date()
          });
        } else {
          // Broadcast to all connected users
          io.emit('system_announcement', {
            title,
            content,
            timestamp: new Date()
          });
        }

      } catch (error) {
        console.error('Error broadcasting announcement:', error);
        socket.emit('error', { message: 'Failed to broadcast announcement' });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`User ${socket.user?.name} disconnected`);
      
      // Emit user offline status to relevant rooms
      if (socket.user?.hostel_id) {
        socket.to(`hostel_${socket.user.hostel_id}`).emit('user_offline', {
          userId: socket.userId,
          userName: socket.user.name,
          timestamp: new Date()
        });
      }
    });

    // Handle connection errors
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  };
};
