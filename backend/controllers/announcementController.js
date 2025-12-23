import asyncHandler from 'express-async-handler';
import Announcement from '../models/Announcement.js';

// @desc    Create a new announcement
// @route   POST /api/v1/hostels/:hostelId/announcements
// @access  Private (Manager only)
export const createAnnouncement = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { title, content, priority, category, expires_at } = req.body;

  const announcement = await Announcement.create({
    title,
    content,
    priority: priority || 'normal',
    category: category || 'general',
    expires_at: expires_at || null,
    hostel_id: hostelId,
    created_by: req.user.id
  });

  const populatedAnnouncement = await Announcement.findById(announcement._id)
    .populate('created_by', 'name email profile_image');

  res.status(201).json({
    success: true,
    message: 'Announcement created successfully',
    data: populatedAnnouncement
  });
});

// @desc    Get all announcements for a hostel
// @route   GET /api/v1/hostels/:hostelId/announcements
// @access  Private (Student/Manager)
export const getHostelAnnouncements = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { priority, category, page = 1, limit = 20, active_only = true } = req.query;

  const query = { hostel_id: hostelId };

  // Only show active announcements by default
  if (active_only === 'true') {
    query.is_active = true;
  }

  // Add filters if provided
  if (priority) query.priority = priority;
  if (category) query.category = category;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: { path: 'created_by', select: 'name email profile_image' }
  };

  const announcements = await Announcement.paginate(query, options);

  res.status(200).json({
    success: true,
    data: announcements
  });
});

// @desc    Get single announcement by ID
// @route   GET /api/v1/hostels/:hostelId/announcements/:announcementId
// @access  Private (Student/Manager)
export const getAnnouncementById = asyncHandler(async (req, res) => {
  const { hostelId, announcementId } = req.params;

  const announcement = await Announcement.findOne({ 
    _id: announcementId, 
    hostel_id: hostelId 
  }).populate('created_by', 'name email profile_image');

  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }

  res.status(200).json({
    success: true,
    data: announcement
  });
});

// @desc    Mark announcement as read
// @route   PATCH /api/v1/hostels/:hostelId/announcements/:announcementId/read
// @access  Private (Student/Manager)
export const markAnnouncementAsRead = asyncHandler(async (req, res) => {
  const { hostelId, announcementId } = req.params;

  const announcement = await Announcement.findOne({ 
    _id: announcementId, 
    hostel_id: hostelId 
  });

  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }

  await announcement.markAsRead(req.user.id);

  res.status(200).json({
    success: true,
    message: 'Announcement marked as read'
  });
});

// @desc    Update announcement
// @route   PUT /api/v1/hostels/:hostelId/announcements/:announcementId
// @access  Private (Manager only)
export const updateAnnouncement = asyncHandler(async (req, res) => {
  const { hostelId, announcementId } = req.params;
  const { title, content, priority, category, is_active, expires_at } = req.body;

  const announcement = await Announcement.findOne({ 
    _id: announcementId, 
    hostel_id: hostelId 
  });

  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }

  // Update fields
  if (title) announcement.title = title;
  if (content) announcement.content = content;
  if (priority) announcement.priority = priority;
  if (category) announcement.category = category;
  if (typeof is_active !== 'undefined') announcement.is_active = is_active;
  if (expires_at) announcement.expires_at = expires_at;

  await announcement.save();

  const updatedAnnouncement = await Announcement.findById(announcement._id)
    .populate('created_by', 'name email profile_image');

  res.status(200).json({
    success: true,
    message: 'Announcement updated successfully',
    data: updatedAnnouncement
  });
});

// @desc    Delete announcement
// @route   DELETE /api/v1/hostels/:hostelId/announcements/:announcementId
// @access  Private (Manager only)
export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const { hostelId, announcementId } = req.params;

  const announcement = await Announcement.findOne({ 
    _id: announcementId, 
    hostel_id: hostelId 
  });

  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }

  await announcement.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Announcement deleted successfully'
  });
});

// @desc    Get unread announcements count for a user
// @route   GET /api/v1/hostels/:hostelId/announcements/unread/count
// @access  Private (Student/Manager)
export const getUnreadCount = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const userId = req.user.id;

  const unreadCount = await Announcement.countDocuments({
    hostel_id: hostelId,
    is_active: true,
    'read_by.user_id': { $ne: userId }
  });

  res.status(200).json({
    success: true,
    data: { unread_count: unreadCount }
  });
});

export default {
  createAnnouncement,
  getHostelAnnouncements,
  getAnnouncementById,
  markAnnouncementAsRead,
  updateAnnouncement,
  deleteAnnouncement,
  getUnreadCount
};

