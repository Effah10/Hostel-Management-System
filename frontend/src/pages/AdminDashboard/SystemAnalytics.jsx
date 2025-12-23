import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const SystemAnalytics = () => {
  const [analytics, setAnalytics] = useState({
    userGrowth: [],
    bookingTrends: [],
    hostelOccupancy: [],
    issueResolution: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateRange, setDateRange] = useState('30'); // days

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [usersResponse, bookingsResponse, hostelsResponse, roomsResponse, issuesResponse] = 
        await Promise.allSettled([
          api.get('/auth/users'),
          api.get('/bookings'),
          api.get('/hostels'),
          api.get('/rooms'),
          api.get('/issues')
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
      const rooms = roomsResponse.status === 'fulfilled'
        ? (roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || roomsResponse.value.data || [])
        : [];
      const issues = issuesResponse.status === 'fulfilled'
        ? (issuesResponse.value.data.data?.docs || issuesResponse.value.data.data || issuesResponse.value.data || [])
        : [];

      // Calculate user growth (by registration date)
      const userGrowth = calculateUserGrowth(users, parseInt(dateRange));
      
      // Calculate booking trends
      const bookingTrends = calculateBookingTrends(bookings, parseInt(dateRange));
      
      // Calculate hostel occupancy
      const hostelOccupancy = calculateHostelOccupancy(hostels, rooms, bookings);
      
      // Calculate issue resolution
      const issueResolution = calculateIssueResolution(issues);

      setAnalytics({
        userGrowth,
        bookingTrends,
        hostelOccupancy,
        issueResolution
      });
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setError('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const calculateUserGrowth = (users, days) => {
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    
    const growth = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const count = users.filter(user => {
        const userDate = new Date(user.createdAt || user.created_at);
        return userDate.toISOString().split('T')[0] <= dateStr;
      }).length;
      growth.push({ date: dateStr, count });
    }
    return growth;
  };

  const calculateBookingTrends = (bookings, days) => {
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    
    const trends = {};
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      trends[dateStr] = {
        total: 0,
        approved: 0,
        pending: 0,
        rejected: 0
      };
    }

    bookings.forEach(booking => {
      const bookingDate = new Date(booking.createdAt || booking.created_at);
      const dateStr = bookingDate.toISOString().split('T')[0];
      if (trends[dateStr]) {
        trends[dateStr].total++;
        if (booking.status === 'approved') trends[dateStr].approved++;
        else if (booking.status === 'pending') trends[dateStr].pending++;
        else if (booking.status === 'rejected') trends[dateStr].rejected++;
      }
    });

    return Object.entries(trends).map(([date, data]) => ({ date, ...data }));
  };

  const calculateHostelOccupancy = (hostels, rooms, bookings) => {
    return hostels.map(hostel => {
      const hostelRooms = rooms.filter(r => r.hostel_id === hostel._id || r.hostel_id?._id === hostel._id);
      const approvedBookings = bookings.filter(b => 
        (b.hostel_id === hostel._id || b.hostel_id?._id === hostel._id) && 
        b.status === 'approved'
      );
      
      const totalCapacity = hostelRooms.reduce((sum, room) => sum + (room.capacity || 1), 0);
      const occupied = approvedBookings.length;
      const occupancyRate = totalCapacity > 0 ? (occupied / totalCapacity) * 100 : 0;

      return {
        name: hostel.name,
        totalRooms: hostelRooms.length,
        totalCapacity,
        occupied,
        occupancyRate: occupancyRate.toFixed(1)
      };
    });
  };

  const calculateIssueResolution = (issues) => {
    const total = issues.length;
    const resolved = issues.filter(i => i.status === 'resolved').length;
    const inProgress = issues.filter(i => i.status === 'in_progress').length;
    const open = issues.filter(i => i.status === 'open').length;
    const resolutionRate = total > 0 ? (resolved / total) * 100 : 0;

    return {
      total,
      resolved,
      inProgress,
      open,
      resolutionRate: resolutionRate.toFixed(1)
    };
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 bg-gray-200 rounded"></div>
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
            <button onClick={fetchAnalytics} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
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
          <h2 className="text-2xl font-bold text-gray-900">System Analytics</h2>
          <p className="text-gray-600 mt-1">Comprehensive insights and trends across the system</p>
        </div>
        <div className="flex items-center space-x-4">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
          <button
            onClick={fetchAnalytics}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* User Growth Chart */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">User Growth</h3>
        <div className="h-64 flex items-end justify-between space-x-1">
          {analytics.userGrowth.slice(-30).map((item, index) => {
            const maxCount = Math.max(...analytics.userGrowth.map(i => i.count));
            const height = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
            return (
              <div key={index} className="flex-1 flex flex-col items-center">
                <div
                  className="w-full bg-blue-500 rounded-t hover:bg-blue-600 transition-colors"
                  style={{ height: `${height}%` }}
                  title={`${item.date}: ${item.count} users`}
                />
                {index % 5 === 0 && (
                  <span className="text-xs text-gray-500 mt-1 transform -rotate-45 origin-left">
                    {new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Booking Trends */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Booking Trends</h3>
        <div className="h-64 flex items-end justify-between space-x-1">
          {analytics.bookingTrends.slice(-30).map((item, index) => {
            const maxCount = Math.max(...analytics.bookingTrends.map(i => i.total));
            const height = maxCount > 0 ? (item.total / maxCount) * 100 : 0;
            const approvedHeight = maxCount > 0 ? (item.approved / maxCount) * 100 : 0;
            return (
              <div key={index} className="flex-1 flex flex-col items-center">
                <div className="w-full flex flex-col-reverse space-y-0.5">
                  <div
                    className="w-full bg-green-500 rounded-t hover:bg-green-600 transition-colors"
                    style={{ height: `${approvedHeight}%` }}
                    title={`Approved: ${item.approved}`}
                  />
                  <div
                    className="w-full bg-yellow-500 hover:bg-yellow-600 transition-colors"
                    style={{ height: `${height - approvedHeight}%` }}
                    title={`Total: ${item.total}`}
                  />
                </div>
                {index % 5 === 0 && (
                  <span className="text-xs text-gray-500 mt-1 transform -rotate-45 origin-left">
                    {new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center space-x-4 mt-4">
          <div className="flex items-center">
            <div className="w-4 h-4 bg-yellow-500 rounded mr-2"></div>
            <span className="text-sm text-gray-600">Total Bookings</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-green-500 rounded mr-2"></div>
            <span className="text-sm text-gray-600">Approved</span>
          </div>
        </div>
      </div>

      {/* Hostel Occupancy */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Hostel Occupancy Rates</h3>
        <div className="space-y-4">
          {analytics.hostelOccupancy.slice(0, 10).map((hostel, index) => (
            <div key={index}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900">{hostel.name}</span>
                <span className="text-sm text-gray-600">
                  {hostel.occupied}/{hostel.totalCapacity} ({hostel.occupancyRate}%)
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all"
                  style={{ width: `${hostel.occupancyRate}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Issue Resolution */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Issue Resolution Statistics</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-gray-900">{analytics.issueResolution.total}</div>
            <div className="text-sm text-gray-600">Total Issues</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600">{analytics.issueResolution.resolved}</div>
            <div className="text-sm text-gray-600">Resolved</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-yellow-600">{analytics.issueResolution.inProgress}</div>
            <div className="text-sm text-gray-600">In Progress</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">{analytics.issueResolution.resolutionRate}%</div>
            <div className="text-sm text-gray-600">Resolution Rate</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemAnalytics;

