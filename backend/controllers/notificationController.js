import asyncHandler from 'express-async-handler';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

// @desc    Get all notifications for user
// @route   GET /api/notifications
// @access  Private
export const getNotifications = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    type, 
    category, 
    read_status,
    priority
  } = req.query;

  const query = { 
    user_id: req.user.id,
    is_active: true
  };

  if (type) query.type = type;
  if (category) query.category = category;
  if (read_status) query.read_status = read_status;
  if (priority) query.priority = priority;

  // Filter out expired notifications
  query.$or = [
    { expires_at: null },
    { expires_at: { $gt: new Date() } }
  ];

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 }
  };

  const notifications = await Notification.paginate(query, options);

  res.json({
    success: true,
    data: notifications
  });
});

// @desc    Get unread notifications count
// @route   GET /api/notifications/unread-count
// @access  Private
export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({
    user_id: req.user.id,
    read_status: 'unread',
    is_active: true,
    $or: [
      { expires_at: null },
      { expires_at: { $gt: new Date() } }
    ]
  });

  res.json({
    success: true,
    data: {
      unread_count: count
    }
  });
});

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);

  if (!notification) {
    res.status(404);
    throw new Error('Notification not found');
  }

  // Check authorization
  if (notification.user_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to update this notification');
  }

  notification.read_status = 'read';
  notification.read_at = new Date();
  await notification.save();

  res.json({
    success: true,
    message: 'Notification marked as read',
    data: notification
  });
});

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/mark-all-read
// @access  Private
export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      user_id: req.user.id,
      read_status: 'unread',
      is_active: true
    },
    {
      read_status: 'read',
      read_at: new Date()
    }
  );

  res.json({
    success: true,
    message: 'All notifications marked as read'
  });
});

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
export const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);

  if (!notification) {
    res.status(404);
    throw new Error('Notification not found');
  }

  // Check authorization
  if (notification.user_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this notification');
  }

  notification.is_active = false;
  await notification.save();

  res.json({
    success: true,
    message: 'Notification deleted successfully'
  });
});

// @desc    Delete all notifications
// @route   DELETE /api/notifications
// @access  Private
export const deleteAllNotifications = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      user_id: req.user.id,
      is_active: true
    },
    {
      is_active: false
    }
  );

  res.json({
    success: true,
    message: 'All notifications deleted successfully'
  });
});

// @desc    Create notification (Admin/Manager only)
// @route   POST /api/notifications
// @access  Private (Admin, Manager)
export const createNotification = asyncHandler(async (req, res) => {
  const {
    user_id,
    type,
    title,
    content,
    priority = 'medium',
    category = 'info',
    action_required = false,
    action_url,
    action_text,
    related_entity,
    scheduled_for,
    expires_at
  } = req.body;

  // Check if user exists
  const targetUser = await User.findById(user_id);
  if (!targetUser) {
    res.status(404);
    throw new Error('Target user not found');
  }

  // Check authorization for managers
  if (req.user.role === 'manager') {
    if (targetUser.hostel_id?.toString() !== req.user.hostel_id?.toString()) {
      res.status(403);
      throw new Error('Not authorized to send notifications to users outside your hostel');
    }
  }

  const notification = await Notification.create({
    user_id,
    type,
    title,
    content,
    priority,
    category,
    action_required,
    action_url,
    action_text,
    related_entity,
    scheduled_for: scheduled_for ? new Date(scheduled_for) : null,
    expires_at: expires_at ? new Date(expires_at) : null
  });

  res.status(201).json({
    success: true,
    message: 'Notification created successfully',
    data: notification
  });
});

// @desc    Bulk create notifications
// @route   POST /api/notifications/bulk
// @access  Private (Admin, Manager)
export const createBulkNotifications = asyncHandler(async (req, res) => {
  const {
    user_ids,
    type,
    title,
    content,
    priority = 'medium',
    category = 'info',
    action_required = false,
    action_url,
    action_text,
    scheduled_for,
    expires_at
  } = req.body;

  if (!Array.isArray(user_ids) || user_ids.length === 0) {
    res.status(400);
    throw new Error('User IDs array is required');
  }

  // Check authorization for managers
  if (req.user.role === 'manager') {
    const users = await User.find({ _id: { $in: user_ids } });
    const unauthorizedUsers = users.filter(
      user => user.hostel_id?.toString() !== req.user.hostel_id?.toString()
    );
    
    if (unauthorizedUsers.length > 0) {
      res.status(403);
      throw new Error('Not authorized to send notifications to users outside your hostel');
    }
  }

  const notifications = user_ids.map(user_id => ({
    user_id,
    type,
    title,
    content,
    priority,
    category,
    action_required,
    action_url,
    action_text,
    scheduled_for: scheduled_for ? new Date(scheduled_for) : null,
    expires_at: expires_at ? new Date(expires_at) : null
  }));

  const createdNotifications = await Notification.insertMany(notifications);

  res.status(201).json({
    success: true,
    message: `${createdNotifications.length} notifications created successfully`,
    data: {
      count: createdNotifications.length,
      notifications: createdNotifications
    }
  });
});

// @desc    Get notification statistics
// @route   GET /api/notifications/stats
// @access  Private
export const getNotificationStats = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));

  const [
    totalNotifications,
    unreadNotifications,
    readNotifications,
    notificationsByType,
    notificationsByPriority
  ] = await Promise.all([
    Notification.countDocuments({
      user_id: req.user.id,
      createdAt: { $gte: startDate }
    }),
    Notification.countDocuments({
      user_id: req.user.id,
      read_status: 'unread',
      createdAt: { $gte: startDate }
    }),
    Notification.countDocuments({
      user_id: req.user.id,
      read_status: 'read',
      createdAt: { $gte: startDate }
    }),
    Notification.aggregate([
      {
        $match: {
          user_id: req.user._id,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]),
    Notification.aggregate([
      {
        $match: {
          user_id: req.user._id,
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  res.json({
    success: true,
    data: {
      total_notifications: totalNotifications,
      unread_notifications: unreadNotifications,
      read_notifications: readNotifications,
      notifications_by_type: notificationsByType,
      notifications_by_priority: notificationsByPriority,
      read_rate: totalNotifications > 0 ? Math.round((readNotifications / totalNotifications) * 100) : 0
    }
  });
});
