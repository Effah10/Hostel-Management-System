import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosConfig';

const Home = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState({
    hostels: [],
    rooms: [],
    bookings: [],
    issues: [],
    stats: {
      totalHostels: 0,
      availableRooms: 0,
      activeBookings: 0,
      pendingIssues: 0
    }
  });

  // Check authentication on component mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);

    // Redirect based on role
    if (parsedUser.role === 'student') {
      navigate('/student-dashboard');
      return;
    } else if (parsedUser.role === 'admin') {
      navigate('/admin');
      return;
    } else if (parsedUser.role === 'manager') {
      navigate('/manager-dashboard');
      return;
    }

    fetchDashboardData();
  }, [navigate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch hostels
      const hostelsResponse = await api.get('/hostels');
      const hostels = hostelsResponse.data.data || hostelsResponse.data || [];
      
      // Fetch rooms
      const roomsResponse = await api.get('/rooms');
      const rooms = roomsResponse.data.data || roomsResponse.data || [];
      
      // Fetch bookings for current user
      const bookingsResponse = await api.get('/bookings');
      const bookings = bookingsResponse.data.data || bookingsResponse.data || [];
      
      // Fetch issues for current user
      const issuesResponse = await api.get('/issues');
      const issues = issuesResponse.data.data || issuesResponse.data || [];

      // Calculate stats
      const availableRooms = rooms.filter(room => room.available_slots > 0).length;
      const activeBookings = bookings.filter(booking => 
        booking.status === 'approved' || booking.status === 'pending'
      ).length;
      const pendingIssues = issues.filter(issue => issue.status === 'pending').length;

      setDashboardData({
        hostels,
        rooms,
        bookings: bookings.slice(0, 5), // Recent 5 bookings
        issues: issues.slice(0, 5), // Recent 5 issues
        stats: {
          totalHostels: hostels.length,
          availableRooms,
          activeBookings,
          pendingIssues
        }
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      // Set default data if API calls fail
      setDashboardData({
        hostels: [],
        rooms: [],
        bookings: [],
        issues: [],
        stats: {
          totalHostels: 0,
          availableRooms: 0,
          activeBookings: 0,
          pendingIssues: 0
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    // Clear authentication data
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    // Redirect to login page
    navigate('/login');
  };

  const sidebarItems = [
    { name: 'Dashboard', icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z', active: true },
    { name: 'Hostels', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4', active: false },
    { name: 'Bookings', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z', active: false },
    { name: 'Issues', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z', active: false },
    { name: 'Notifications', icon: 'M15 17h5l-5 5v-5zM4.828 7l2.586 2.586a2 2 0 002.828 0L12.828 7H4.828z', active: false },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation Bar */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              {/* Mobile menu button */}
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              
              {/* Logo */}
              <div className="flex items-center">
                <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center mr-3">
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <div className="flex items-center">
                  <span className="text-2xl font-bold text-gray-900">Hostel</span>
                  <span className="text-2xl font-bold text-blue-600 ml-1">HMS</span>
                </div>
              </div>
            </div>
            
            {/* User profile and logout */}
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-sm font-medium text-blue-600">
                    {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-700 hidden sm:block">
                  {user?.name || 'User'}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex">
        {/* Sidebar */}
        <div className={`${sidebarOpen ? 'block' : 'hidden'} lg:block lg:w-64 lg:flex-shrink-0`}>
          <div className="h-full bg-white shadow-sm border-r border-gray-200">
            <nav className="mt-5 px-2">
              <div className="space-y-1">
                {sidebarItems.map((item) => (
                  <button
                    key={item.name}
                    className={`${
                      item.active
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    } group flex items-center px-2 py-2 text-sm font-medium rounded-md border-l-4 transition duration-200 w-full text-left`}
                  >
                    <svg
                      className={`${
                        item.active ? 'text-blue-500' : 'text-gray-400 group-hover:text-gray-500'
                      } mr-3 h-5 w-5`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                    </svg>
                    {item.name}
                  </button>
                ))}
              </div>
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <main className="py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Welcome Section */}
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                  Welcome back, {user?.name || 'Student'}!
                </h1>
                <p className="mt-2 text-gray-600">
                  Here's what's happening with your hostel management today.
                </p>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
                <div className="bg-white overflow-hidden shadow rounded-lg">
                  <div className="p-5">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <div className="h-8 w-8 bg-blue-500 rounded-md flex items-center justify-center">
                          <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                          </svg>
                        </div>
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-gray-500 truncate">Total Hostels</dt>
                          <dd className="text-lg font-medium text-gray-900">{dashboardData.stats.totalHostels}</dd>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg">
                  <div className="p-5">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <div className="h-8 w-8 bg-green-500 rounded-md flex items-center justify-center">
                          <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                          </svg>
                        </div>
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-gray-500 truncate">Available Rooms</dt>
                          <dd className="text-lg font-medium text-gray-900">{dashboardData.stats.availableRooms}</dd>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg">
                  <div className="p-5">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <div className="h-8 w-8 bg-yellow-500 rounded-md flex items-center justify-center">
                          <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-gray-500 truncate">Active Bookings</dt>
                          <dd className="text-lg font-medium text-gray-900">{dashboardData.stats.activeBookings}</dd>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white overflow-hidden shadow rounded-lg">
                  <div className="p-5">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <div className="h-8 w-8 bg-red-500 rounded-md flex items-center justify-center">
                          <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                          </svg>
                        </div>
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-gray-500 truncate">Pending Issues</dt>
                          <dd className="text-lg font-medium text-gray-900">{dashboardData.stats.pendingIssues}</dd>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Recent Bookings */}
                <div className="bg-white shadow rounded-lg">
                  <div className="px-4 py-5 sm:p-6">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Recent Bookings</h3>
                    <div className="flow-root">
                      <ul className="-my-5 divide-y divide-gray-200">
                        {dashboardData.bookings.length > 0 ? (
                          dashboardData.bookings.map((booking, index) => (
                            <li key={index} className="py-4">
                              <div className="flex items-center space-x-4">
                                <div className="flex-shrink-0">
                                  <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                                    booking.status === 'approved' ? 'bg-green-100' :
                                    booking.status === 'pending' ? 'bg-yellow-100' : 'bg-red-100'
                                  }`}>
                                    <span className={`text-xs font-medium ${
                                      booking.status === 'approved' ? 'text-green-800' :
                                      booking.status === 'pending' ? 'text-yellow-800' : 'text-red-800'
                                    }`}>
                                      {booking.status?.charAt(0).toUpperCase()}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-gray-900 truncate">
                                    Room {booking.room_id || 'N/A'}
                                  </p>
                                  <p className="text-sm text-gray-500 truncate">
                                    Status: {booking.status || 'Unknown'}
                                  </p>
                                </div>
                                <div className="flex-shrink-0 text-sm text-gray-500">
                                  {new Date(booking.createdAt || Date.now()).toLocaleDateString()}
                                </div>
                              </div>
                            </li>
                          ))
                        ) : (
                          <li className="py-4 text-center text-gray-500">
                            No recent bookings found
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Recent Issues */}
                <div className="bg-white shadow rounded-lg">
                  <div className="px-4 py-5 sm:p-6">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Recent Issues</h3>
                    <div className="flow-root">
                      <ul className="-my-5 divide-y divide-gray-200">
                        {dashboardData.issues.length > 0 ? (
                          dashboardData.issues.map((issue, index) => (
                            <li key={index} className="py-4">
                              <div className="flex items-center space-x-4">
                                <div className="flex-shrink-0">
                                  <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                                    issue.status === 'resolved' ? 'bg-green-100' :
                                    issue.status === 'pending' ? 'bg-yellow-100' : 'bg-red-100'
                                  }`}>
                                    <span className={`text-xs font-medium ${
                                      issue.status === 'resolved' ? 'text-green-800' :
                                      issue.status === 'pending' ? 'text-yellow-800' : 'text-red-800'
                                    }`}>
                                      {issue.status?.charAt(0).toUpperCase()}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-gray-900 truncate">
                                    {issue.description || 'No description'}
                                  </p>
                                  <p className="text-sm text-gray-500 truncate">
                                    Status: {issue.status || 'Unknown'}
                                  </p>
                                </div>
                                <div className="flex-shrink-0 text-sm text-gray-500">
                                  {new Date(issue.createdAt || Date.now()).toLocaleDateString()}
                                </div>
                              </div>
                            </li>
                          ))
                        ) : (
                          <li className="py-4 text-center text-gray-500">
                            No recent issues found
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default Home;