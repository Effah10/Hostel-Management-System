import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const AdminStats = ({ onNavigateTab }) => {
  const [stats, setStats] = useState({
    totalHostels: 0,
    totalRooms: 0,
    totalUsers: 0,
    totalBookings: 0,
    totalIssues: 0,
    openIssues: 0,
    pendingBookings: 0,
    activeUsers: 0,
    totalReviews: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [
        hostelsResponse,
        roomsResponse,
        usersResponse,
        bookingsResponse,
        issuesResponse
      ] = await Promise.allSettled([
        api.get('/hostels?approval_status=approved'),
        api.get('/rooms?limit=1000'), // Fetch all rooms with high limit
        api.get('/auth/users'),
        api.get('/bookings'),
        api.get('/issues')
      ]);

      // Process hostels data - only count approved hostels
      const hostelsData = hostelsResponse.status === 'fulfilled' 
        ? hostelsResponse.value.data.data?.docs || hostelsResponse.value.data.data || hostelsResponse.value.data || []
        : [];
      const hostels = hostelsData.filter(h => h.approval_status === 'approved' && h.is_active !== false);

      // Process rooms data - handle both paginated and non-paginated responses
      let rooms = [];
      let totalRoomsCount = 0;
      if (roomsResponse.status === 'fulfilled') {
        const responseData = roomsResponse.value.data;
        if (responseData?.data) {
          // Check if it's paginated (has docs property) or direct array
          rooms = responseData.data.docs || responseData.data || [];
          // Get total count from pagination if available
          totalRoomsCount = responseData.data.totalDocs || responseData.data.total || rooms.length;
        } else {
          // Direct array response
          rooms = responseData || [];
          totalRoomsCount = rooms.length;
        }
      }
      
      // Use total count if available, otherwise use array length
      const roomsCount = totalRoomsCount > 0 ? totalRoomsCount : rooms.length;

      // Process users data
      const users = usersResponse.status === 'fulfilled' 
        ? usersResponse.value.data.data?.docs || usersResponse.value.data.data || usersResponse.value.data || []
        : [];

      // Process bookings data
      const bookings = bookingsResponse.status === 'fulfilled' 
        ? bookingsResponse.value.data.data?.docs || bookingsResponse.value.data.data || bookingsResponse.value.data || []
        : [];

      // Process issues data
      const issues = issuesResponse.status === 'fulfilled' 
        ? issuesResponse.value.data.data?.docs || issuesResponse.value.data.data || issuesResponse.value.data || []
        : [];

      // Calculate stats
      const activeUsers = users.filter(user => user.is_active !== false).length;
      const pendingBookings = bookings.filter(booking => booking.status === 'pending').length;
      const openIssues = issues.filter(issue => ['open', 'in_progress'].includes(issue.status)).length;
      const totalReviews = issues.filter(issue => issue.feedback?.rating).length;

      setStats({
        totalHostels: hostels.length,
        totalRooms: roomsCount,
        totalUsers: users.length,
        totalBookings: bookings.length,
        totalIssues: issues.length,
        openIssues,
        pendingBookings,
        activeUsers,
        totalReviews
      });

    } catch (error) {
      console.error('Error fetching stats:', error);
      setError('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Hostels',
      value: stats.totalHostels,
      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
      color: 'blue',
      bgColor: 'bg-blue-500',
      textColor: 'text-blue-600',
      onClick: () => onNavigateTab && onNavigateTab('hostels')
    },
    {
      title: 'Total Rooms',
      value: stats.totalRooms,
      icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z',
      color: 'green',
      bgColor: 'bg-green-500',
      textColor: 'text-green-600',
      onClick: () => onNavigateTab && onNavigateTab('rooms')
    },
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
      color: 'purple',
      bgColor: 'bg-purple-500',
      textColor: 'text-purple-600',
      onClick: () => onNavigateTab && onNavigateTab('users')
    },
    {
      title: 'Total Bookings',
      value: stats.totalBookings,
      icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
      color: 'yellow',
      bgColor: 'bg-yellow-500',
      textColor: 'text-yellow-600',
      onClick: () => onNavigateTab && onNavigateTab('bookings')
    },
    {
      title: 'Open Issues',
      value: stats.openIssues,
      icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z',
      color: 'red',
      bgColor: 'bg-red-500',
      textColor: 'text-red-600',
      onClick: () => onNavigateTab && onNavigateTab('issues')
    },
    {
      title: 'Pending Bookings',
      value: stats.pendingBookings,
      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
      color: 'orange',
      bgColor: 'bg-orange-500',
      textColor: 'text-orange-600',
      onClick: () => onNavigateTab && onNavigateTab('bookings')
    },
    {
      title: 'Reviews',
      value: stats.totalReviews,
      icon: 'M11 17l-5 3 1-5.5L3 10l5.5-.8L11 4l2.5 5.2L19 10l-4 4.5 1 5.5-5-3z',
      color: 'indigo',
      bgColor: 'bg-indigo-500',
      textColor: 'text-indigo-600',
      onClick: () => onNavigateTab && onNavigateTab('reviews')
    }
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Loading skeleton for stats cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white overflow-hidden shadow rounded-lg animate-pulse">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 bg-gray-200 rounded-md"></div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-6 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error Loading Statistics</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button
              onClick={fetchStats}
              className="mt-2 text-sm text-red-600 hover:text-red-500 underline"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((card, index) => (
          <button key={index} onClick={card.onClick} className="text-left bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition duration-200 focus:outline-none">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className={`h-8 w-8 ${card.bgColor} rounded-md flex items-center justify-center`}>
                    <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={card.icon} />
                    </svg>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">{card.title}</dt>
                    <dd className={`text-2xl font-bold ${card.textColor}`}>{card.value}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Quick Actions</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button onClick={() => onNavigateTab && onNavigateTab('bookings')} className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          View Bookings
        </button>
        <button onClick={() => onNavigateTab && onNavigateTab('messages')} className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          Track Messages
        </button>
        <button onClick={() => onNavigateTab && onNavigateTab('analytics')} className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          View Analytics
        </button>
        <button onClick={() => onNavigateTab && onNavigateTab('logs')} className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Activity Logs
        </button>
        <button onClick={() => onNavigateTab && onNavigateTab('approvals')} className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Manager Approvals
        </button>
        <button onClick={() => onNavigateTab && onNavigateTab('reviews')} className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200">
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5 3 1-5.5L3 10l5.5-.8L11 4l2.5 5.2L19 10l-4 4.5 1 5.5-5-3z" />
          </svg>
          Reviews
        </button>
      </div>
        </div>
      </div>

      {/* System Status */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">System Status</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-2 w-2 bg-green-400 rounded-full"></div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900">Database</p>
                <p className="text-sm text-gray-500">Connected</p>
              </div>
            </div>
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-2 w-2 bg-green-400 rounded-full"></div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900">API Server</p>
                <p className="text-sm text-gray-500">Online</p>
              </div>
            </div>
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-2 w-2 bg-green-400 rounded-full"></div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900">WebSocket</p>
                <p className="text-sm text-gray-500">Active</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminStats;
