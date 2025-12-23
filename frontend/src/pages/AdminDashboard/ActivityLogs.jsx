import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const ActivityLogs = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    type: 'all',
    user: 'all',
    dateRange: '7'
  });

  useEffect(() => {
    fetchActivities();
  }, [filters]);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all data to generate activity logs
      const [usersResponse, bookingsResponse, hostelsResponse, issuesResponse, messagesResponse] = 
        await Promise.allSettled([
          api.get('/auth/users'),
          api.get('/bookings'),
          api.get('/hostels'),
          api.get('/issues'),
          api.get('/messages')
        ]);

      const users = usersResponse.status === 'fulfilled' 
        ? (usersResponse.value.data.data?.docs || usersResponse.value.data.data || usersResponse.value.data || [])
        : [];
      const bookings = bookingsResponse.status === 'fulfilled'
        ? (bookingsResponse.value.data.data?.docs || bookingsResponse.value.data.data || bookingsResponse.value.data || [])
        : [];
      const hostels = hostelsResponse.status === 'fulfilled'
        ? (hostelsResponse.value.data.data?.docs || hostelsResponse.value.data.data || hostelsResponse.value.data || [])
        : [];
      const issues = issuesResponse.status === 'fulfilled'
        ? (issuesResponse.value.data.data?.docs || issuesResponse.value.data.data || issuesResponse.value.data || [])
        : [];
      const messages = messagesResponse.status === 'fulfilled'
        ? (messagesResponse.value.data.data?.docs || messagesResponse.value.data.data || messagesResponse.value.data || [])
        : [];

      // Generate activity logs from all data
      const activityLogs = [];

      // User activities
      users.forEach(user => {
        activityLogs.push({
          id: `user-${user._id}`,
          type: 'user',
          action: 'user_registered',
          description: `User ${user.name} (${user.email}) registered`,
          user: user.name,
          userId: user._id,
          timestamp: user.createdAt || user.created_at,
          metadata: { role: user.role }
        });
      });

      // Booking activities
      bookings.forEach(booking => {
        activityLogs.push({
          id: `booking-${booking._id}`,
          type: 'booking',
          action: `booking_${booking.status}`,
          description: `Booking ${booking.status} for ${booking.student_id?.name || 'Unknown'} at ${booking.hostel_id?.name || 'Unknown'}`,
          user: booking.student_id?.name || 'Unknown',
          userId: booking.student_id?._id || booking.student_id,
          timestamp: booking.updatedAt || booking.updated_at || booking.createdAt || booking.created_at,
          metadata: { 
            status: booking.status,
            hostel: booking.hostel_id?.name,
            room: booking.room_id?.room_number
          }
        });
      });

      // Hostel activities
      hostels.forEach(hostel => {
        activityLogs.push({
          id: `hostel-${hostel._id}`,
          type: 'hostel',
          action: 'hostel_created',
          description: `Hostel ${hostel.name} created`,
          user: hostel.manager_id?.name || 'Unknown',
          userId: hostel.manager_id?._id || hostel.manager_id,
          timestamp: hostel.createdAt || hostel.created_at,
          metadata: { 
            name: hostel.name,
            location: hostel.location?.city
          }
        });
      });

      // Issue activities
      issues.forEach(issue => {
        activityLogs.push({
          id: `issue-${issue._id}`,
          type: 'issue',
          action: `issue_${issue.status}`,
          description: `Issue "${issue.title}" ${issue.status} by ${issue.reported_by?.name || 'Unknown'}`,
          user: issue.reported_by?.name || 'Unknown',
          userId: issue.reported_by?._id || issue.reported_by,
          timestamp: issue.updatedAt || issue.updated_at || issue.createdAt || issue.created_at,
          metadata: { 
            status: issue.status,
            priority: issue.priority,
            category: issue.category
          }
        });
      });

      // Message activities (recent messages only)
      messages.slice(0, 100).forEach(message => {
        if (message.deleted || message.is_deleted || message.deleted_at) return;
        activityLogs.push({
          id: `message-${message._id}`,
          type: 'message',
          action: 'message_sent',
          description: `Message sent from ${message.sender_id?.name || 'Unknown'} to ${message.receiver_id?.name || 'Unknown'}`,
          user: message.sender_id?.name || 'Unknown',
          userId: message.sender_id?._id || message.sender_id,
          timestamp: message.createdAt || message.created_at,
          metadata: { 
            receiver: message.receiver_id?.name,
            preview: message.content?.text?.substring(0, 50)
          }
        });
      });

      // Sort by timestamp (newest first)
      activityLogs.sort((a, b) => {
        const dateA = new Date(a.timestamp);
        const dateB = new Date(b.timestamp);
        return dateB - dateA;
      });

      // Filter by date range
      const days = parseInt(filters.dateRange);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      const filteredLogs = activityLogs.filter(log => {
        const logDate = new Date(log.timestamp);
        return logDate >= cutoffDate;
      });

      // Apply type filter
      const typeFiltered = filters.type === 'all' 
        ? filteredLogs 
        : filteredLogs.filter(log => log.type === filters.type);

      setActivities(typeFiltered.slice(0, 500)); // Limit to 500 most recent
    } catch (error) {
      console.error('Error fetching activities:', error);
      setError('Failed to load activity logs');
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (type) => {
    const icons = {
      user: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
      booking: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
      hostel: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
      issue: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z',
      message: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z'
    };
    return icons[type] || 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z';
  };

  const getActionColor = (type) => {
    const colors = {
      user: 'bg-blue-100 text-blue-800',
      booking: 'bg-green-100 text-green-800',
      hostel: 'bg-purple-100 text-purple-800',
      issue: 'bg-red-100 text-red-800',
      message: 'bg-yellow-100 text-yellow-800'
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp);
    const now = new Date();
    const diffInSeconds = (now - date) / 1000;

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`;
    
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-20 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button onClick={fetchActivities} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Activity Logs</h2>
          <p className="text-gray-600 mt-1">Track all system activities and user actions</p>
        </div>
        <button
          onClick={fetchActivities}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white shadow rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Activity Type</label>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Types</option>
              <option value="user">User Activities</option>
              <option value="booking">Bookings</option>
              <option value="hostel">Hostels</option>
              <option value="issue">Issues</option>
              <option value="message">Messages</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Date Range</label>
            <select
              value={filters.dateRange}
              onChange={(e) => setFilters({ ...filters, dateRange: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="1">Last 24 hours</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <input
              type="text"
              placeholder="Search activities..."
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="divide-y divide-gray-200">
          {activities.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              No activities found for the selected filters
            </div>
          ) : (
            activities.map((activity) => (
              <div key={activity.id} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-start space-x-4">
                  <div className={`flex-shrink-0 p-2 rounded-md ${getActionColor(activity.type)}`}>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={getActionIcon(activity.type)} />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{activity.description}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          By: {activity.user} • {formatTimestamp(activity.timestamp)}
                        </p>
                        {activity.metadata && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {Object.entries(activity.metadata).map(([key, value]) => (
                              <span key={key} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                                {key}: {value}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className={`ml-4 px-2 py-1 text-xs font-medium rounded-full ${getActionColor(activity.type)}`}>
                        {activity.type}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ActivityLogs;

