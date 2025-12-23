import asyncHandler from 'express-async-handler';
import HostelIssue from '../models/HostelIssue.js';

// @desc    Create a new hostel issue
// @route   POST /api/v1/hostels/:hostelId/issues
// @access  Private (Student/Manager)
export const createIssue = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { title, description, category, priority, room_number } = req.body;

  const issue = await HostelIssue.create({
    title,
    description,
    category,
    priority: priority || 'medium',
    room_number,
    hostel_id: hostelId,
    created_by: req.user.id
  });

  const populatedIssue = await HostelIssue.findById(issue._id)
    .populate('created_by', 'name email profile_image')
    .populate('hostel_id', 'name');

  res.status(201).json({
    success: true,
    message: 'Issue reported successfully',
    data: populatedIssue
  });
});

// @desc    Get all issues for a hostel
// @route   GET /api/v1/hostels/:hostelId/issues
// @access  Private (Student/Manager)
export const getHostelIssues = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;
  const { status, category, priority, page = 1, limit = 20 } = req.query;

  const query = { hostel_id: hostelId };

  // Add filters if provided
  if (status) query.status = status;
  if (category) query.category = category;
  if (priority) query.priority = priority;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: 'created_by', select: 'name email profile_image' },
      { path: 'resolved_by', select: 'name email' }
    ]
  };

  const issues = await HostelIssue.paginate(query, options);

  res.status(200).json({
    success: true,
    data: issues
  });
});

// @desc    Get single issue by ID
// @route   GET /api/v1/hostels/:hostelId/issues/:issueId
// @access  Private (Student/Manager)
export const getIssueById = asyncHandler(async (req, res) => {
  const { hostelId, issueId } = req.params;

  const issue = await HostelIssue.findOne({ _id: issueId, hostel_id: hostelId })
    .populate('created_by', 'name email profile_image contact')
    .populate('resolved_by', 'name email')
    .populate('hostel_id', 'name location');

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  res.status(200).json({
    success: true,
    data: issue
  });
});

// @desc    Update issue status
// @route   PATCH /api/v1/hostels/:hostelId/issues/:issueId
// @access  Private (Manager only)
export const updateIssueStatus = asyncHandler(async (req, res) => {
  const { hostelId, issueId } = req.params;
  const { status, manager_notes, priority } = req.body;

  const issue = await HostelIssue.findOne({ _id: issueId, hostel_id: hostelId });

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Update fields
  if (status) issue.status = status;
  if (manager_notes) issue.manager_notes = manager_notes;
  if (priority) issue.priority = priority;

  // If resolved, set resolved_at and resolved_by
  if (status === 'resolved' || status === 'closed') {
    issue.resolved_at = new Date();
    issue.resolved_by = req.user.id;
  }

  await issue.save();

  const updatedIssue = await HostelIssue.findById(issue._id)
    .populate('created_by', 'name email profile_image')
    .populate('resolved_by', 'name email');

  res.status(200).json({
    success: true,
    message: 'Issue updated successfully',
    data: updatedIssue
  });
});

// @desc    Delete an issue
// @route   DELETE /api/v1/hostels/:hostelId/issues/:issueId
// @access  Private (Creator or Manager)
export const deleteIssue = asyncHandler(async (req, res) => {
  const { hostelId, issueId } = req.params;

  const issue = await HostelIssue.findOne({ _id: issueId, hostel_id: hostelId });

  if (!issue) {
    res.status(404);
    throw new Error('Issue not found');
  }

  // Only creator or manager can delete
  if (req.user.role !== 'manager' && issue.created_by.toString() !== req.user.id) {
    res.status(403);
    throw new Error('Not authorized to delete this issue');
  }

  await issue.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Issue deleted successfully'
  });
});

// @desc    Get issue statistics for a hostel
// @route   GET /api/v1/hostels/:hostelId/issues/stats
// @access  Private (Manager)
export const getIssueStats = asyncHandler(async (req, res) => {
  const { hostelId } = req.params;

  const stats = await HostelIssue.aggregate([
    { $match: { hostel_id: mongoose.Types.ObjectId(hostelId) } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
        in_progress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
        closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } }
      }
    }
  ]);

  res.status(200).json({
    success: true,
    data: stats[0] || { total: 0, pending: 0, in_progress: 0, resolved: 0, closed: 0 }
  });
});

export default {
  createIssue,
  getHostelIssues,
  getIssueById,
  updateIssueStatus,
  deleteIssue,
  getIssueStats
};

