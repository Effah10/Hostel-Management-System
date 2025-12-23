import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axiosConfig';

const Overview = ({ user, hostel, selectedHostelId, onHostelSelect, onNavigateToHostels, onNavigateToTab }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [stats, setStats] = useState({
    totalRooms: 0,
    occupiedRooms: 0,
    availableSlots: 0,
    totalOccupants: 0,
    activeIssues: 0,
    pendingBookings: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [managerHostels, setManagerHostels] = useState([]);
  const [loadingHostels, setLoadingHostels] = useState(true);

  const fetchDashboardStats = useCallback(async () => {
    if (!hostel?._id) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [
        roomsResponse,
        bookingsResponse,
        issuesResponse,
        usersResponse
      ] = await Promise.allSettled([
        api.get(`/rooms/hostels/${hostel._id}/rooms`),
        api.get('/bookings'),
        api.get('/issues'),
        api.get('/auth/users')
      ]);

      // Process rooms data
      const rooms = roomsResponse.status === 'fulfilled' 
        ? roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || roomsResponse.value.data || []
        : [];

      // Process bookings data
      const bookings = bookingsResponse.status === 'fulfilled' 
        ? bookingsResponse.value.data.data?.docs || bookingsResponse.value.data.data || bookingsResponse.value.data || []
        : [];

      // Process issues data
      const issues = issuesResponse.status === 'fulfilled' 
        ? issuesResponse.value.data.data?.docs || issuesResponse.value.data.data || issuesResponse.value.data || []
        : [];

      // Process users data
      const users = usersResponse.status === 'fulfilled' 
        ? usersResponse.value.data.data?.docs || usersResponse.value.data.data || usersResponse.value.data || []
        : [];
      
      // Count students in this hostel
      const studentsInHostel = users.filter(user => 
        user.role === 'student' && user.hostel_id === hostel._id
      ).length;

      // Calculate stats
      const occupiedRooms = rooms.filter(room => room.occupants && room.occupants.length > 0).length;
      const availableSlots = rooms.reduce((sum, room) => sum + (room.available_slots || 0), 0);
      
      // Filter issues for this hostel
      const hostelIssues = issues.filter(issue => issue.hostel_id === hostel._id);
      const activeIssues = hostelIssues.filter(issue => ['open', 'in_progress'].includes(issue.status)).length;
      
      // Filter bookings for this hostel
      const hostelBookings = bookings.filter(booking => booking.hostel_id === hostel._id);
      const pendingBookings = hostelBookings.filter(booking => booking.status === 'pending').length;

      setStats({
        totalRooms: rooms.length,
        occupiedRooms,
        availableSlots,
        totalOccupants: studentsInHostel,
        activeIssues,
        pendingBookings
      });

    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      setError('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  }, [hostel]);

  // Fetch manager's hostels to check if they have any
  const fetchManagerHostels = useCallback(async () => {
    const managerId = user?._id || user?.id;
    if (!managerId) {
      setLoadingHostels(false);
      return;
    }

    try {
      setLoadingHostels(true);
      const response = await api.get(`/hostels?manager_id=${managerId}`);
      if (response.data.success) {
        const hostelData = response.data.data?.docs || response.data.data || [];
        setManagerHostels(hostelData);
      }
    } catch (err) {
      console.error('Error fetching manager hostels:', err);
    } finally {
      setLoadingHostels(false);
    }
  }, [user]);

  useEffect(() => {
    fetchManagerHostels();
  }, [fetchManagerHostels]);

  // Listen for hostel updates (when hostels are added, edited, or deleted)
  useEffect(() => {
    const handleHostelsUpdated = () => {
      fetchManagerHostels();
    };

    window.addEventListener('hostelsUpdated', handleHostelsUpdated);
    return () => {
      window.removeEventListener('hostelsUpdated', handleHostelsUpdated);
    };
  }, [fetchManagerHostels]);

  useEffect(() => {
    if (hostel) {
      fetchDashboardStats();
    } else {
      setLoading(false);
    }
  }, [hostel, fetchDashboardStats]);

  // Listen for room updates from other components
  useEffect(() => {
    const handleRoomsUpdated = () => {
      if (hostel) {
        fetchDashboardStats();
      }
    };

    window.addEventListener('roomsUpdated', handleRoomsUpdated);
    return () => {
      window.removeEventListener('roomsUpdated', handleRoomsUpdated);
    };
  }, [hostel, fetchDashboardStats]);

  // Listen for booking updates from other components
  useEffect(() => {
    const handleBookingsUpdated = () => {
      if (hostel) {
        fetchDashboardStats();
      }
    };

    window.addEventListener('bookingsUpdated', handleBookingsUpdated);
    return () => {
      window.removeEventListener('bookingsUpdated', handleBookingsUpdated);
    };
  }, [hostel, fetchDashboardStats]);

  // Show welcome message only if manager has NO hostels at all
  if (!hostel && !loading && !loadingHostels && managerHostels.length === 0) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <div className="max-w-2xl mx-auto">
            <svg className="mx-auto h-32 w-32 text-blue-400 mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Welcome to HostelHub Manager Dashboard! 👋
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Get started by adding your first hostel to the platform. Once you've listed your hostel, 
              you'll be able to manage rooms, track occupants, handle issues, and much more.
            </p>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-8 text-left">
              <h3 className="text-lg font-semibold text-blue-900 mb-3">What you can do:</h3>
              <ul className="space-y-2 text-blue-800">
                <li className="flex items-start">
                  <svg className="h-5 w-5 text-blue-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  List multiple hostels with detailed information
                </li>
                <li className="flex items-start">
                  <svg className="h-5 w-5 text-blue-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Manage rooms and track availability
                </li>
                <li className="flex items-start">
                  <svg className="h-5 w-5 text-blue-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Communicate with students and handle bookings
                </li>
                <li className="flex items-start">
                  <svg className="h-5 w-5 text-blue-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Resolve issues and maintenance requests efficiently
                </li>
              </ul>
            </div>

            <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-6 mb-8">
              <div className="flex items-center justify-center text-green-700 mb-2">
                <svg className="h-6 w-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="font-semibold text-lg">Free Listing!</span>
              </div>
              <p className="text-gray-700">
                List your hostel on our platform for FREE (0 GHS). Start attracting students today!
              </p>
            </div>

            <button
              onClick={onNavigateToHostels}
              className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white text-lg rounded-lg hover:from-blue-700 hover:to-blue-800 font-semibold transition-all shadow-lg hover:shadow-xl gap-3"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Your First Hostel
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleHostelChange = (event) => {
    const newHostelId = event.target.value;
    if (onHostelSelect) {
      onHostelSelect(newHostelId || null);
    }
  };

  const selectionEnabled = managerHostels.length > 0 && typeof onHostelSelect === 'function';
  const currentSelectionId = selectedHostelId || hostel?._id || '';

  // Show informative overview if manager has hostels but no selected hostel
  if (!hostel && !loading && !loadingHostels && managerHostels.length > 0) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Select a hostel to view its dashboard overview</h2>
              <p className="text-gray-600 mt-1">
                You currently manage {managerHostels.length} {managerHostels.length === 1 ? 'hostel' : 'hostels'}. Choose one to view detailed performance metrics.
              </p>
            </div>
            {selectionEnabled && (
              <div className="flex items-center gap-3">
                <div className="relative">
                  <label htmlFor="overview-hostel-selector" className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                    Select Hostel
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <select
                      id="overview-hostel-selector"
                      value={currentSelectionId}
                      onChange={handleHostelChange}
                      className="appearance-none bg-white border-2 border-gray-200 rounded-lg pl-10 pr-10 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 hover:border-gray-300 transition-all shadow-sm hover:shadow-md cursor-pointer min-w-[200px]"
                    >
                      <option value="">Choose a hostel</option>
                      {managerHostels.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name || 'Unnamed Hostel'}
                        </option>
                      ))}
                    </select>
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl shadow-lg p-8 text-white">
          <h1 className="text-3xl font-bold mb-2">Welcome back, {user?.name || 'Manager'}! 👋</h1>
          <p className="text-blue-100 text-lg">
            Here's an overview of your HostelHub Manager Dashboard
          </p>
        </div>

        {/* Dashboard Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Manager Dashboard Overview */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-blue-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-blue-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Dashboard Overview</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              Your central command center for managing all aspects of your hostel operations. 
              Monitor key metrics, track bookings, and stay on top of important activities.
            </p>
          </button>

          {/* Hostels Overview */}
          <button
            type="button"
            onClick={onNavigateToHostels}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-green-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-green-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Manage Hostels</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              You currently have <span className="font-semibold text-green-600">{managerHostels.length}</span> {managerHostels.length === 1 ? 'hostel' : 'hostels'} listed. Click to view, edit, or add new hostels to your portfolio.
            </p>
          </button>

          {/* Rooms Overview */}
          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-purple-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-purple-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Manage Rooms</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              Create and manage room configurations, set availability, track occupancy, 
              and visualize your hostel structure with our interactive 3D view.
            </p>
          </button>

          {/* Bookings Overview */}
          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('bookings')}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-orange-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-orange-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Bookings</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              Review and approve student booking requests, manage reservations, 
              and keep track of all booking activities across your hostels.
            </p>
          </button>

          {/* Messages Overview */}
          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('communication')}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-pink-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-pink-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Messages</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              Communicate directly with students, respond to inquiries, 
              and maintain excellent customer service through our messaging system.
            </p>
          </button>

          {/* Reports Overview */}
          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('reports')}
            className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-indigo-300 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 bg-indigo-500 rounded-lg flex items-center justify-center mr-4">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Reports & Analytics</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">
              Access detailed analytics, generate reports on occupancy rates, 
              revenue, and performance metrics to make data-driven decisions.
            </p>
          </button>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              onClick={onNavigateToHostels}
              className="flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              View Hostels
            </button>
            <button
              onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
              className="flex items-center justify-center px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
            >
              <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
              </svg>
              Manage Rooms
            </button>
            <button
              onClick={() => onNavigateToTab && onNavigateToTab('bookings')}
              className="flex items-center justify-center px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
            >
              <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              View Bookings
            </button>
            <button
              onClick={() => onNavigateToTab && onNavigateToTab('communication')}
              className="flex items-center justify-center px-4 py-3 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors font-medium"
            >
              <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Messages
            </button>
          </div>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Rooms',
      value: stats.totalRooms,
      icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z',
      color: 'blue',
      bgColor: 'bg-blue-500',
      textColor: 'text-blue-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('rooms') : null
    },
    {
      title: 'Occupied Rooms',
      value: stats.occupiedRooms,
      icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
      color: 'green',
      bgColor: 'bg-green-500',
      textColor: 'text-green-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('bookings') : null
    },
    {
      title: 'Available Bed Space',
      value: stats.availableSlots,
      icon: 'M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4',
      color: 'yellow',
      bgColor: 'bg-yellow-500',
      textColor: 'text-yellow-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('rooms') : null
    },
    {
      title: 'Total Occupants',
      value: stats.totalOccupants,
      icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
      color: 'purple',
      bgColor: 'bg-purple-500',
      textColor: 'text-purple-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('reports') : null
    },
    {
      title: 'Active Issues',
      value: stats.activeIssues,
      icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z',
      color: 'red',
      bgColor: 'bg-red-500',
      textColor: 'text-red-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('issues') : null
    },
    {
      title: 'Pending Bookings',
      value: stats.pendingBookings,
      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
      color: 'orange',
      bgColor: 'bg-orange-500',
      textColor: 'text-orange-600',
      onClick: () => onNavigateToTab ? onNavigateToTab('bookings') : null
    }
  ];

  if (loading || loadingHostels) {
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
              onClick={fetchDashboardStats}
              className="mt-2 text-sm text-red-600 hover:text-red-500 underline"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderSummaryView = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">
              Welcome back, {user?.name || 'Manager'}! 👋
            </h2>
            <p className="text-gray-600 mt-2">
              Manage your hostels, monitor bookings, and keep residents happy. Use the actions below to jump straight into work.
            </p>
          </div>
          <div className="flex items-end gap-4">
            {selectionEnabled && (
              <div className="relative">
                <label htmlFor="overview-hostel-summary-selector" className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Focus Hostel
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <select
                    id="overview-hostel-summary-selector"
                    value={currentSelectionId}
                    onChange={handleHostelChange}
                    className="appearance-none bg-white border-2 border-gray-200 rounded-lg pl-10 pr-10 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 hover:border-gray-300 transition-all shadow-sm hover:shadow-md cursor-pointer min-w-[200px]"
                  >
                    <option value="">Choose a hostel</option>
                    {managerHostels.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.name || 'Unnamed Hostel'}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 text-white text-sm font-semibold shadow-md hover:from-blue-700 hover:to-blue-800 hover:shadow-lg transition-all transform hover:scale-[1.02]"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              View Detailed Dashboard
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left">
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-blue-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Dashboard Overview</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            Your central command center for managing all aspects of your hostel operations. Monitor key metrics, track bookings, and stay on top of important activities.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToHostels}
          className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-green-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
        >
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-green-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Manage Hostels</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            You currently have <span className="font-semibold text-green-600">{managerHostels.length}</span> {managerHostels.length === 1 ? 'hostel' : 'hostels'} listed. Click to view, edit, or add new hostels to your portfolio.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
          className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-purple-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
        >
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-purple-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Manage Rooms</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            Create and manage room configurations, set availability, track occupancy, and visualize your hostel structure with our interactive 3D view.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateToTab && onNavigateToTab('bookings')}
          className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-orange-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500"
        >
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-orange-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Bookings</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            Review and approve student booking requests, manage reservations, and keep track of all booking activities across your hostels.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateToTab && onNavigateToTab('communication')}
          className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-pink-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-pink-500"
        >
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-pink-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Messages</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            Communicate directly with students, respond to inquiries, and maintain excellent customer service through our messaging system.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigateToTab && onNavigateToTab('reports')}
          className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 text-left hover:shadow-xl hover:border-indigo-300 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          <div className="flex items-center mb-4">
            <div className="h-12 w-12 bg-indigo-500 rounded-lg flex items-center justify-center mr-4">
              <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Reports & Analytics</h3>
          </div>
          <p className="text-gray-600 text-sm leading-relaxed">
            Access detailed analytics, generate reports on occupancy rates, revenue, and performance metrics to make data-driven decisions.
          </p>
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
        <h3 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={onNavigateToHostels}
            className="flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            View Hostels
          </button>
          <button
            onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
            className="flex items-center justify-center px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
          >
            <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
            </svg>
            Manage Rooms
          </button>
          <button
            onClick={() => onNavigateToTab && onNavigateToTab('bookings')}
            className="flex items-center justify-center px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
          >
            <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            View Bookings
          </button>
          <button
            onClick={() => onNavigateToTab && onNavigateToTab('communication')}
            className="flex items-center justify-center px-4 py-3 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors font-medium"
          >
            <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Messages
          </button>
        </div>
      </div>
    </div>
  );

  const renderDetailedView = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow border border-gray-200 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Viewing Hostel Overview</h2>
          <p className="text-sm text-gray-600">
            Switch between your hostels to see specific metrics and quick actions for each location.
          </p>
        </div>
        <div className="flex items-end gap-4">
          {selectionEnabled && (
            <div className="relative">
              <label htmlFor="overview-hostel-switcher" className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Switch Hostel
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <select
                  id="overview-hostel-switcher"
                  value={currentSelectionId}
                  onChange={handleHostelChange}
                  className="appearance-none bg-white border-2 border-gray-200 rounded-lg pl-10 pr-10 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 hover:border-gray-300 transition-all shadow-sm hover:shadow-md cursor-pointer min-w-[200px]"
                >
                  {managerHostels.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name || 'Unnamed Hostel'}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowDetails(false)}
            className="inline-flex items-center px-5 py-2.5 rounded-lg border-2 border-gray-300 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 transition-all shadow-sm hover:shadow-md transform hover:scale-[1.02]"
          >
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Summary
          </button>
        </div>
      </div>

      {/* Hostel Info Card */}
      {hostel && (
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg leading-6 font-medium text-gray-900">{hostel.name}</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {hostel.location?.address}, {hostel.location?.city}, {hostel.location?.state} - {hostel.location?.pincode}
                </p>
                <p className="mt-2 text-sm text-gray-600">{hostel.description}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Contact</p>
                <p className="text-sm font-medium text-gray-900">{hostel.contact_info?.phone}</p>
                <p className="text-sm text-gray-500">{hostel.contact_info?.email}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((card, index) => (
          <button
            key={index}
            type="button"
            onClick={card.onClick}
            className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition duration-200 text-left focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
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
            <button
              type="button"
              onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Add Room
            </button>
            <button
              type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('issues')}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              View Issues
            </button>
            <button
              type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('communication')}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Chat with Students
            </button>
            <button
              type="button"
              onClick={() => onNavigateToTab && onNavigateToTab('settings')}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Update Settings
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Recent Activity</h3>
          <div className="space-y-3">
            <div className="flex items-center text-sm text-gray-500">
              <div className="h-2 w-2 bg-green-400 rounded-full mr-3"></div>
              <span>Dashboard loaded successfully</span>
              <span className="ml-auto">Just now</span>
            </div>
            <div className="flex items-center text-sm text-gray-500">
              <div className="h-2 w-2 bg-blue-400 rounded-full mr-3"></div>
              <span>Hostel information updated</span>
              <span className="ml-auto">2 hours ago</span>
            </div>
            <div className="flex items-center text-sm text-gray-500">
              <div className="h-2 w-2 bg-yellow-400 rounded-full mr-3"></div>
              <span>New issue reported</span>
              <span className="ml-auto">1 day ago</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return showDetails ? renderDetailedView() : renderSummaryView();
};

export default Overview;
