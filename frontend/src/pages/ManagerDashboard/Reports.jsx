import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const Reports = ({ user, hostel }) => {
  const [stats, setStats] = useState({
    totalBookings: 0,
    totalRevenue: 0,
    occupancyRate: 0,
    averageBookingDuration: 0,
    monthlyData: []
  });
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30'); // days
  const [error, setError] = useState(null);

  useEffect(() => {
    // Always try to fetch reports, even if no hostel is set
    fetchReports();
  }, [user, dateRange]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);

      const [bookingsResponse, roomsResponse] = await Promise.allSettled([
        api.get('/bookings'),
        api.get(`/rooms`)
      ]);

      const allBookings = bookingsResponse.status === 'fulfilled'
        ? bookingsResponse.value.data.data?.docs || bookingsResponse.value.data.data || []
        : [];

      const allRooms = roomsResponse.status === 'fulfilled'
        ? roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || []
        : [];

      // Backend already filters by manager's hostel_id, so use bookings directly
      const hostelBookings = allBookings;
      const hostelRooms = allRooms;

      // Calculate stats
      const totalRevenue = hostelBookings.reduce((sum, b) => sum + (b.pricing?.total_amount || 0), 0);
      const occupiedRooms = hostelRooms.filter(r => r.occupants && r.occupants.length > 0).length;
      const occupancyRate = hostelRooms.length > 0 
        ? ((occupiedRooms / hostelRooms.length) * 100).toFixed(1)
        : 0;
      
      const avgDuration = hostelBookings.length > 0
        ? (hostelBookings.reduce((sum, b) => sum + (b.booking_dates?.duration_months || 0), 0) / hostelBookings.length).toFixed(1)
        : 0;

      // Monthly data for chart
      const monthlyData = generateMonthlyData(hostelBookings);

      setStats({
        totalBookings: hostelBookings.length,
        totalRevenue,
        occupancyRate,
        averageBookingDuration: avgDuration,
        monthlyData,
        approvedBookings: hostelBookings.filter(b => b.status === 'approved').length,
        pendingBookings: hostelBookings.filter(b => b.status === 'pending').length
      });

    } catch (err) {
      console.error('Error fetching reports:', err);
      setError('Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const generateMonthlyData = (bookings) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentYear = new Date().getFullYear();
    const monthlyStats = months.map((month, index) => {
      const monthBookings = bookings.filter(b => {
        const bookingDate = new Date(b.createdAt);
        return bookingDate.getFullYear() === currentYear && bookingDate.getMonth() === index;
      });
      
      return {
        month,
        bookings: monthBookings.length,
        revenue: monthBookings.reduce((sum, b) => sum + (b.pricing?.total_amount || 0), 0)
      };
    });

    return monthlyStats;
  };

  const exportReport = () => {
    const reportData = {
      hostel: hostel?.name || 'All Hostels',
      generatedAt: new Date().toISOString(),
      dateRange: `Last ${dateRange} days`,
      stats,
      monthlyData: stats.monthlyData
    };

    const dataStr = JSON.stringify(reportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hostel-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button onClick={fetchReports} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show empty state if no data
  if (stats.totalBookings === 0 && stats.totalRevenue === 0) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">📊 Reports & Analytics</h2>
            <p className="text-gray-600 mt-1">View performance metrics and insights</p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">No report data available yet</h3>
          <p className="text-gray-600 mt-1">
            Once you receive bookings and reservations, detailed reports and analytics will appear here.
          </p>
          <div className="mt-6 text-sm text-gray-500">
            <p>💡 <strong>Tip:</strong> Bookings and revenue data will be automatically tracked and displayed in your reports.</p>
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
          <h2 className="text-2xl font-bold text-gray-900">📊 Reports & Analytics</h2>
          <p className="text-gray-600 mt-1">View performance metrics and insights</p>
        </div>
        <div className="flex gap-3">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
          <button
            onClick={exportReport}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Export Report
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-600">Total Revenue</h3>
            <svg className="h-8 w-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-3xl font-bold text-gray-900">GHS {stats.totalRevenue.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">From {stats.totalBookings} bookings</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-green-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-600">Occupancy Rate</h3>
            <svg className="h-8 w-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.occupancyRate}%</p>
          <p className="text-xs text-gray-500 mt-1">Current occupancy</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-600">Avg. Duration</h3>
            <svg className="h-8 w-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.averageBookingDuration}</p>
          <p className="text-xs text-gray-500 mt-1">Months per booking</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-orange-500">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-600">Pending</h3>
            <svg className="h-8 w-8 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.pendingBookings}</p>
          <p className="text-xs text-gray-500 mt-1">Awaiting approval</p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Bookings Chart */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Monthly Bookings</h3>
          <div className="space-y-3">
            {stats.monthlyData.slice(0, 6).map((data) => (
              <div key={data.month}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">{data.month}</span>
                  <span className="text-gray-600">{data.bookings} bookings</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min((data.bookings / 10) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Revenue Chart */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Monthly Revenue</h3>
          <div className="space-y-3">
            {stats.monthlyData.slice(0, 6).map((data) => (
              <div key={data.month}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">{data.month}</span>
                  <span className="text-gray-600">GHS {data.revenue.toLocaleString()}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-green-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min((data.revenue / 50000) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Booking Status Breakdown */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Booking Status Distribution</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center p-4 bg-yellow-50 rounded-lg">
            <div className="text-2xl font-bold text-yellow-600">{stats.pendingBookings}</div>
            <div className="text-xs text-gray-600">Pending</div>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">{stats.approvedBookings}</div>
            <div className="text-xs text-gray-600">Approved</div>
          </div>
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{stats.totalBookings}</div>
            <div className="text-xs text-gray-600">Total</div>
          </div>
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {stats.totalBookings > 0 ? ((stats.approvedBookings / stats.totalBookings) * 100).toFixed(0) : 0}%
            </div>
            <div className="text-xs text-gray-600">Approval Rate</div>
          </div>
          <div className="text-center p-4 bg-indigo-50 rounded-lg">
            <div className="text-2xl font-bold text-indigo-600">
              {stats.totalRevenue > 0 ? (stats.totalRevenue / stats.totalBookings).toFixed(0) : 0}
            </div>
            <div className="text-xs text-gray-600">Avg. Value (GHS)</div>
          </div>
        </div>
      </div>

      {/* Insights & Recommendations */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl shadow-lg p-6 border border-blue-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          Insights & Recommendations
        </h3>
        <div className="space-y-3">
          {stats.pendingBookings > 0 && (
            <div className="flex items-start gap-3 text-sm">
              <div className="h-2 w-2 bg-yellow-500 rounded-full mt-1.5"></div>
              <p className="text-gray-700">
                You have <strong>{stats.pendingBookings}</strong> pending booking(s). Review and approve them to increase occupancy.
              </p>
            </div>
          )}
          {stats.occupancyRate < 50 && (
            <div className="flex items-start gap-3 text-sm">
              <div className="h-2 w-2 bg-blue-500 rounded-full mt-1.5"></div>
              <p className="text-gray-700">
                Your occupancy rate is <strong>{stats.occupancyRate}%</strong>. Consider promotional offers to attract more students.
              </p>
            </div>
          )}
          {stats.approvedBookings > 0 && (
            <div className="flex items-start gap-3 text-sm">
              <div className="h-2 w-2 bg-green-500 rounded-full mt-1.5"></div>
              <p className="text-gray-700">
                Great job! You have <strong>{stats.approvedBookings}</strong> approved booking(s) this period.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;

