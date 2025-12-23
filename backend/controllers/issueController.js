import asyncHandler from 'express-async-handler';
import Issue from '../models/Issue.js';
import User from '../models/User.js';
import Hostel from '../models/Hostel.js';
import Notification from '../models/Notification.js';
import Booking from '../models/Booking.js';

// @desc    Create new issue
// @route   POST /api/issues
// @access  Private (Student)
export const createIssue = asyncHandler(async (req, res) => {
  const {
    hostel_id,
    room_id,
    title,
    description,
    category,
    priority = 'medium',
    images,
    location_details
  } = req.body;

  // Check if hostel exists
  const hostel = await Hostel.findById(hostel_id);
  if (!hostel) {
    res.status(404);
    throw new Error('Hostel not found');
  }

  // Check if user belongs to this hostel (only if they have a hostel assigned)
  // Allow students to report issues for hostels they're booking or have bookings in
  if (req.user.role === 'student') {
    const student = await User.findById(req.user.id);
    const hasHostelAssignment = student.hostel_id?.toString() === hostel_id;
    
    // Check if student has a booking in this hostel
    const hasBooking = await Booking.findOne({
      student_id: req.user.id,
      hostel_id: hostel_id,
      status: { $in: ['pending', 'approved', 'confirmed'] }
    });
    
    if (!hasHostelAssignment && !hasBooking) {
      res.status(403);
      throw new Error('You can only report issues for hostels you are assigned to or have bookings in');
    }
  }

  const issue = await Issue.create({
    student_id: req.user.id,
    hostel_id,
    room_id,
    title,
    description,
    category,
    priority,
    images,
    location_details
  });

  // Create notification for hostel manager
  const manager = await User.findById(hostel.manager_id);
  if (manager) {
    await Notification.create({
      user_id: manager._id,
      type: 'issue_update',
      title: 'New Issue Reported',
      content: `A new ${category} issue has been reported: ${title}`,
      priority: priority === 'urgent' ? 'urgent' : 'medium',
      category: 'info',
      related_entity: {
        type: 'issue',
        id: issue._id
      },
      action_url: `/issues/${issue._id}`,
      action_text: 'View Issue'
    });
  }

  const populatedIssue = await Issue.findById(issue._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type');

  res.status(201).json({
    success: true,
    message: 'Issue reported successfully',
    data: populatedIssue
  });
});

// @desc    Get all issues
// @route   GET /api/issues
// @access  Private
export const getIssues = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    status, 
    category, 
    priority,
    student_id,
    hostel_id,
    assigned_to
  } = req.query;

  const query = {};

  // Add filters based on user role
  if (req.user.role === 'student') {
    query.student_id = req.user.id;
  } else if (req.user.role === 'manager') {
    query.hostel_id = req.user.hostel_id;
  }

  if (status) query.status = status;
  if (category) query.category = category;
  if (priority) query.priority = priority;
  if (student_id && req.user.role !== 'student') query.student_id = student_id;
  if (hostel_id && req.user.role !== 'manager') query.hostel_id = hostel_id;
  if (assigned_to) query.assigned_to = assigned_to;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'student_id', select: 'name email contact' },
      { path: 'hostel_id', select: 'name location' },
      { path: 'room_id', select: 'room_number type' },
      { path: 'assigned_to', select: 'name email contact' }
    ]
  };

  const issues = await Issue.paginate(query, options);

  res.json({
    success: true,
    data: issues
  });
});

// @desc    Get single issue
// @route   GET /api/issues/:id
// @access  Private
export const getIssue = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location contact_info')
    .populate('room_id', 'room_number type')
    .populate('assigned_to', 'name email contact');

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Check authorization
  if (req.user.role === 'student' && issue.student_id._id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to view this issue');
  }

  if (req.user.role === 'manager' && issue.hostel_id._id.toString() !== req.user.hostel_id?.toString()) {
    res.status(403);
    throw new Error('Not authorized to view this issue');
  }

  res.json({
    success: true,
    data: issue
  });
});

// @desc    Update issue status
// @route   PUT /api/issues/:id/status
// @access  Private (Manager, Admin, Assigned Staff)
export const updateIssueStatus = asyncHandler(async (req, res) => {
  const { status, resolution_notes, estimated_cost, actual_cost } = req.body;

  const issue = await Issue.findById(req.params.id).populate('hostel_id');

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Check authorization
  const isAuthorized = req.user.role === 'admin' || 
                      issue.hostel_id.manager_id.toString() === req.user.id ||
                      issue.assigned_to?.toString() === req.user.id;

  if (!isAuthorized) {
    res.status(403);
    throw new Error('Not authorized to update this issue');
  }

  const oldStatus = issue.status;
  issue.status = status;

  if (status === 'in_progress' && !issue.assigned_to) {
    issue.assigned_to = req.user.id;
    issue.assigned_date = new Date();
  }

  if (status === 'resolved') {
    issue.resolution_notes = resolution_notes;
    issue.resolved_date = new Date();
    issue.actual_cost = actual_cost;
  }

  if (estimated_cost) issue.estimated_cost = estimated_cost;

  await issue.save();

  // Create notification for student
  await Notification.create({
    user_id: issue.student_id,
    type: 'issue_update',
    title: 'Issue Status Updated',
    content: `Your issue "${issue.title}" status has been updated to ${status}`,
    priority: 'medium',
    category: 'info',
    related_entity: {
      type: 'issue',
      id: issue._id
    },
    action_url: `/issues/${issue._id}`,
    action_text: 'View Issue'
  });

  const updatedIssue = await Issue.findById(issue._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type')
    .populate('assigned_to', 'name email contact');

  res.json({
    success: true,
    message: 'Issue status updated successfully',
    data: updatedIssue
  });
});

// @desc    Assign issue to staff
// @route   PUT /api/issues/:id/assign
// @access  Private (Manager, Admin)
export const assignIssue = asyncHandler(async (req, res) => {
  const { assigned_to } = req.body;

  const issue = await Issue.findById(req.params.id).populate('hostel_id');

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Check authorization
  const isAuthorized = req.user.role === 'admin' || 
                      issue.hostel_id.manager_id.toString() === req.user.id;

  if (!isAuthorized) {
    res.status(403);
    throw new Error('Not authorized to assign this issue');
  }

  // Check if assigned user exists
  const assignedUser = await User.findById(assigned_to);
  if (!assignedUser) {
    res.status(404);
    throw new Error('Assigned user not found');
  }

  issue.assigned_to = assigned_to;
  issue.assigned_date = new Date();
  issue.status = 'in_progress';

  await issue.save();

  // Create notification for assigned user
  await Notification.create({
    user_id: assigned_to,
    type: 'issue_update',
    title: 'Issue Assigned to You',
    content: `You have been assigned to resolve: ${issue.title}`,
    priority: issue.priority === 'urgent' ? 'urgent' : 'medium',
    category: 'info',
    related_entity: {
      type: 'issue',
      id: issue._id
    },
    action_url: `/issues/${issue._id}`,
    action_text: 'View Issue'
  });

  const updatedIssue = await Issue.findById(issue._id)
    .populate('student_id', 'name email contact')
    .populate('hostel_id', 'name location')
    .populate('room_id', 'room_number type')
    .populate('assigned_to', 'name email contact');

  res.json({
    success: true,
    message: 'Issue assigned successfully',
    data: updatedIssue
  });
});

// @desc    Add feedback to resolved issue
// @route   PUT /api/issues/:id/feedback
// @access  Private (Student - own issue)
export const addFeedback = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;

  const issue = await Issue.findById(req.params.id);

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Check authorization
  if (issue.student_id.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to add feedback to this issue');
  }

  // Check if issue is resolved
  if (issue.status !== 'resolved') {
    res.status(400);
    throw new Error('Feedback can only be added to resolved issues');
  }

  issue.feedback = { rating, comment };
  await issue.save();

  res.json({
    success: true,
    message: 'Feedback added successfully',
    data: issue
  });
});

// @desc    Get issue statistics
// @route   GET /api/issues/stats
// @access  Private (Admin, Manager)
export const getIssueStats = asyncHandler(async (req, res) => {
  const { hostel_id } = req.query;
  const query = {};

  if (hostel_id) query.hostel_id = hostel_id;
  if (req.user.role === 'manager') query.hostel_id = req.user.hostel_id;

  const [
    totalIssues,
    openIssues,
    inProgressIssues,
    resolvedIssues,
    urgentIssues
  ] = await Promise.all([
    Issue.countDocuments(query),
    Issue.countDocuments({ ...query, status: 'open' }),
    Issue.countDocuments({ ...query, status: 'in_progress' }),
    Issue.countDocuments({ ...query, status: 'resolved' }),
    Issue.countDocuments({ ...query, priority: 'urgent' })
  ]);

  const avgResolutionTime = await Issue.aggregate([
    { $match: { ...query, status: 'resolved', resolved_date: { $exists: true } } },
    {
      $group: {
        _id: null,
        avgHours: { $avg: { $divide: [{ $subtract: ['$resolved_date', '$createdAt'] }, 1000 * 60 * 60] } }
      }
    }
  ]);

  res.json({
    success: true,
    data: {
      total_issues: totalIssues,
      open_issues: openIssues,
      in_progress_issues: inProgressIssues,
      resolved_issues: resolvedIssues,
      urgent_issues: urgentIssues,
      avg_resolution_time_hours: avgResolutionTime[0]?.avgHours ? Math.round(avgResolutionTime[0].avgHours * 100) / 100 : 0
    }
  });
});
