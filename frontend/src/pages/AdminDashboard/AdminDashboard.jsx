import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/shared/DashboardLayout';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import ErrorState from '../../components/shared/ErrorState';
import { SIDEBAR_ITEMS } from '../../constants/designSystem';
const AdminStats = lazy(() => import('./AdminStats'));
const HostelManagement = lazy(() => import('./HostelManagement'));
const RoomManagement = lazy(() => import('./RoomManagement'));
const UserManagement = lazy(() => import('./UserManagement'));
const IssueTracker = lazy(() => import('./IssueTracker'));
const BookingsManagement = lazy(() => import('./BookingsManagement'));
const MessagesTracking = lazy(() => import('./MessagesTracking'));
const SystemAnalytics = lazy(() => import('./SystemAnalytics'));
const ActivityLogs = lazy(() => import('./ActivityLogs'));
const ManagerApprovals = lazy(() => import('./ManagerApprovals'));
const ReviewsManagement = lazy(() => import('./ReviewsManagement'));
const AdminChat = lazy(() => import('./AdminChat'));
const AdminSettings = lazy(() => import('./AdminSettings'));

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [error, setError] = useState(null);

  // Check authentication and admin role on component mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const parsedUser = JSON.parse(userData);
    
    // Check if user is admin
    if (parsedUser.role !== 'admin') {
      if (parsedUser.role === 'manager') {
        navigate('/manager-dashboard');
      } else {
        navigate('/home');
      }
      return;
    }

    setUser(parsedUser);
    setLoading(false);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const sidebarItems = SIDEBAR_ITEMS.admin;

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <AdminStats user={user} onNavigateTab={setActiveTab} />;
      case 'approvals':
        return <ManagerApprovals />;
      case 'hostels':
        return <HostelManagement user={user} />;
      case 'rooms':
        return <RoomManagement user={user} />;
      case 'users':
        return <UserManagement user={user} />;
      case 'issues':
        return <IssueTracker user={user} />;
      case 'bookings':
        return <BookingsManagement user={user} />;
      case 'reviews':
        return <ReviewsManagement />;
      case 'messages':
        return <MessagesTracking user={user} />;
      case 'chat':
        return <AdminChat />;
      case 'analytics':
        return <SystemAnalytics user={user} />;
      case 'logs':
        return <ActivityLogs user={user} />;
      case 'settings':
        return <AdminSettings />;
      default:
        return <AdminStats user={user} />;
    }
  };

  const titleMap = {
    dashboard: 'Admin Dashboard',
    approvals: 'Manager Approvals',
    hostels: 'Hostel Management',
    rooms: 'Room Management',
    users: 'User Management',
    bookings: 'Bookings',
    reviews: 'Reviews & Feedback',
    messages: 'Message Logs',
    chat: 'Admin Chat',
    issues: 'Issue Tracker',
    analytics: 'System Analytics',
    logs: 'Activity Logs',
    settings: 'Platform Settings'
  };

  return (
    <DashboardLayout
      user={user}
      sidebarItems={sidebarItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={handleLogout}
      loading={loading}
      error={error}
      onRetry={() => window.location.reload()}
      title={titleMap[activeTab] || 'Admin Dashboard'}
    >
      <div className="animate-fadeIn">
        <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', padding: '1.5rem' }}><LoadingSpinner /></div>}>
          {renderContent()}
        </Suspense>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
