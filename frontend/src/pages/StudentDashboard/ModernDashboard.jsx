import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '../../api/axiosConfig';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import DashboardCard from './DashboardCard';
import RentStatusChart from './Charts/RentStatusChart';
import AttendanceChart from './Charts/AttendanceChart';
import AttendanceTable from './components/AttendanceTable';
import RevenueCard from './components/RevenueCard';

const ModernDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState({
    vacantRooms: 0,
    totalRooms: 0,
    complaints: 0,
    totalComplaints: 0,
    totalTenants: 0,
    maxTenants: 0,
    newlyJoined: [],
    leftTenants: [],
    rentStatus: { paid: 0, unpaid: 0 },
    attendance: [],
    revenue: { income: 0, expenses: 0 }
  });

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [
        roomsResponse,
        issuesResponse,
        usersResponse
      ] = await Promise.allSettled([
        api.get('/rooms'),
        api.get('/issues'),
        api.get('/auth/users')
      ]);

      // Process data
      const rooms = roomsResponse.status === 'fulfilled' 
        ? roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || roomsResponse.value.data || []
        : [];

      const issues = issuesResponse.status === 'fulfilled' 
        ? issuesResponse.value.data.data?.docs || issuesResponse.value.data.data || issuesResponse.value.data || []
        : [];

      const users = usersResponse.status === 'fulfilled' 
        ? usersResponse.value.data.data?.docs || usersResponse.value.data.data || usersResponse.value.data || []
        : [];

      // Calculate metrics
      const vacantRooms = rooms.filter(room => room.is_available && (!room.occupants || room.occupants.length < room.capacity)).length;
      const totalRooms = rooms.length;
      const studentIssues = issues.filter(issue => issue.student_id === user._id);
      const totalTenants = users.filter(user => user.role === 'student').length;
      const maxTenants = rooms.reduce((sum, room) => sum + room.capacity, 0);

      // Mock data for charts (replace with real data when available)
      const newlyJoined = [
        { month: 'Jan', count: 12 },
        { month: 'Feb', count: 18 },
        { month: 'Mar', count: 15 },
        { month: 'Apr', count: 22 },
        { month: 'May', count: 19 },
        { month: 'Jun', count: 25 },
        { month: 'Jul', count: 20 },
        { month: 'Aug', count: 16 }
      ];

      const leftTenants = [
        { month: 'Jan', count: 8 },
        { month: 'Feb', count: 12 },
        { month: 'Mar', count: 10 },
        { month: 'Apr', count: 15 },
        { month: 'May', count: 11 },
        { month: 'Jun', count: 18 },
        { month: 'Jul', count: 14 },
        { month: 'Aug', count: 9 }
      ];

      const rentStatus = {
        paid: 65,
        unpaid: 35
      };

      const attendance = [
        { name: 'Bella', roomNo: '101', checkIn: '08:00 PM', checkout: '09:15 AM', status: 'Active' },
        { name: 'Georgia', roomNo: '105', checkIn: '07:30 PM', checkout: '10:50 AM', status: 'Active' },
        { name: 'Jesvita', roomNo: '301', checkIn: '--', checkout: '08:15 AM', status: 'Inactive' },
        { name: 'Georgia', roomNo: '301', checkIn: '--', checkout: '08:15 AM', status: 'Inactive' }
      ];

      const revenue = {
        income: 75,
        expenses: 25
      };

      setDashboardData({
        vacantRooms,
        totalRooms,
        complaints: studentIssues.length,
        totalComplaints: issues.length,
        totalTenants,
        maxTenants,
        newlyJoined,
        leftTenants,
        rentStatus,
        attendance,
        revenue
      });

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const parsedUser = JSON.parse(userData);
    
    if (parsedUser.role !== 'student') {
      if (parsedUser.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (parsedUser.role === 'manager') {
        navigate('/manager-dashboard');
      } else {
        navigate('/login');
      }
      return;
    }

    setUser(parsedUser);
    fetchDashboardData();
    setLoading(false);
  }, [navigate, fetchDashboardData]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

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

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 max-w-md">
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-blue-100 rounded-full">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-blue-800 mb-2">Error Loading Dashboard</h3>
            <p className="text-blue-600 mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen bg-gray-50 flex"
    >
      {/* Sidebar */}
      <Sidebar user={user} onLogout={handleLogout} />
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Navigation */}
        <Topbar user={user} />
        
        {/* Dashboard Content */}
        <main className="flex-1 p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            
            {/* Row 1: Top Cards */}
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              <DashboardCard
                title="Vacant Rooms"
                value={`${dashboardData.vacantRooms}/${dashboardData.totalRooms}`}
                icon="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z"
                bgColor="bg-blue-100"
                iconColor="text-blue-600"
                onClick={() => navigate('/student-dashboard')}
              />
              <DashboardCard
                title="Received Complaints"
                value={`${dashboardData.complaints}/${dashboardData.totalComplaints}`}
                icon="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                bgColor="bg-green-100"
                iconColor="text-green-600"
                onClick={() => navigate('/student-dashboard/issues')}
              />
              <DashboardCard
                title="Total Tenants"
                value={`${dashboardData.totalTenants}/${dashboardData.maxTenants}`}
                icon="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"
                bgColor="bg-purple-100"
                iconColor="text-purple-600"
                onClick={() => navigate('/student-dashboard/bookings')}
              />
            </motion.div>

            {/* Row 2: Charts */}
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <div className="bg-white rounded-2xl shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Newly joined vs Left</h3>
                <AttendanceChart 
                  newlyJoined={dashboardData.newlyJoined}
                  leftTenants={dashboardData.leftTenants}
                />
              </div>
              <div className="bg-white rounded-2xl shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Rent status</h3>
                <RentStatusChart data={dashboardData.rentStatus} />
              </div>
            </motion.div>

            {/* Row 3: Table + Revenue Card */}
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              <div className="lg:col-span-2">
                <AttendanceTable data={dashboardData.attendance} />
              </div>
              <div className="lg:col-span-1">
                <RevenueCard data={dashboardData.revenue} />
              </div>
            </motion.div>

          </div>
        </main>
      </div>
    </motion.div>
  );
};

export default ModernDashboard;
