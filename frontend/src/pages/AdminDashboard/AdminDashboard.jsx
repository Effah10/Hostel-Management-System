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
      case 'messages':
        return <MessagesTracking user={user} />;
      case 'analytics':
        return <SystemAnalytics user={user} />;
      case 'logs':
        return <ActivityLogs user={user} />;
      default:
        return <AdminStats user={user} />;
    }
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
      title={activeTab === 'dashboard' ? 'Admin Dashboard' : activeTab.replace('_', ' ')}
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