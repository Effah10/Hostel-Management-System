import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, Routes, Route } from 'react-router-dom';
import api from '../../api/axiosConfig';
import DashboardLayout from '../../components/shared/DashboardLayout';
import Overview from './Overview';
import Communication from './Communication';
import Settings from './Settings';
import ManageHostels from './ManageHostels';
import ManageRooms from './ManageRooms';
import AddHostelAndRooms from './AddHostelAndRooms';
import ManagerRooms3DView from './ManagerRooms3DView';
import Bookings from './Bookings';
import Reports from './Reports';
import Issues from './Issues';
import Onboarding from './Onboarding';

const ManagerDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [hostel, setHostel] = useState(null);
  const [hostels, setHostels] = useState([]);
  const [selectedHostelId, setSelectedHostelId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [error] = useState(null);
  const [showAddHostelAndRooms, setShowAddHostelAndRooms] = useState(false);
  const [onboardingStatus, setOnboardingStatus] = useState(null);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Check authentication and manager role on component mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const parsedUser = JSON.parse(userData);
    
    // Check if user is manager
    if (parsedUser.role !== 'manager') {
      if (parsedUser.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/home');
      }
      return;
    }

    setUser(parsedUser);
    setLoading(false);
  }, [navigate]);

  // Handle routing for manage-hostels page
  useEffect(() => {
    if (location.pathname === '/manager/manage-hostels') {
      setActiveTab('hostels');
    }
  }, [location.pathname]);

  const fetchHostelData = useCallback(async (hostelId) => {
    if (!hostelId) {
      // Manager doesn't have a hostel yet, this is okay
      setHostel(null);
      return;
    }

    try {
      const response = await api.get(`/hostels/${hostelId}`);
      if (response.data.success) {
        setHostel(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching hostel data:', error);
      // Don't set error, just leave hostel as null
      setHostel(null);
    }
  }, []);

  // Listen for profile updates to refresh user state
  useEffect(() => {
    const handleProfileUpdate = (event) => {
      // Update user state from event detail or localStorage
      const updatedUser = event.detail?.user || JSON.parse(localStorage.getItem('user') || '{}');
      setUser(updatedUser);
    };

    const handleUserUpdate = () => {
      // Refresh user from localStorage
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
          // Also refresh hostel data if hostel_id exists
          if (parsedUser.hostel_id) {
            fetchHostelData(parsedUser.hostel_id);
          }
        } catch (error) {
          console.error('Error parsing user data:', error);
        }
      }
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('userUpdated', handleUserUpdate);

    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('userUpdated', handleUserUpdate);
    };
  }, [fetchHostelData]);

  const fetchManagerHostels = useCallback(async (manager) => {
    const managerId = manager?._id || manager?.id;
    if (!managerId) return;
    try {
      const response = await api.get(`/hostels?manager_id=${managerId}&limit=100`);
      if (response.data.success) {
        const data = response.data.data;
        const docs = Array.isArray(data?.docs) ? data.docs : Array.isArray(data) ? data : [];
        setHostels(docs);

        const preferredId = manager.hostel_id || selectedHostelId;
        const nextHostel =
          docs.find((h) => h._id === preferredId) ||
          (docs.length > 0 ? docs[0] : null);

        if (nextHostel) {
          setHostel(nextHostel);
          setSelectedHostelId(nextHostel._id);
          await fetchHostelData(nextHostel._id);
        } else {
          setHostel(null);
          setSelectedHostelId(null);
        }
      }
    } catch (error) {
      console.error('Error fetching manager hostels:', error);
    }
  }, [selectedHostelId, fetchHostelData]);

  // Check onboarding status for new managers
  const checkOnboardingStatus = useCallback(async () => {
    if (!user || user.role !== 'manager') {
      setCheckingOnboarding(false);
      return;
    }

    try {
      const response = await api.get('/onboarding/progress');
      if (response.data.success) {
        const data = response.data.data;
        setOnboardingStatus(data);
        
        // For existing managers (already onboarded), skip onboarding check
        const isExistingManager = data.completed || 
                                 (user.hostel_id && user.approvalStatus?.status === 'approved');
        
        if (!isExistingManager && !data.completed) {
          // New manager needs onboarding - check if on onboarding page
          if (location.pathname !== '/manager-dashboard/onboarding') {
            // Only redirect if email is verified (to avoid redirect loop)
            if (user.isEmailVerified) {
              navigate('/manager-dashboard/onboarding');
            }
          }
        }
      }
    } catch (error) {
      console.error('Error checking onboarding status:', error);
    } finally {
      setCheckingOnboarding(false);
    }
  }, [user, location.pathname, navigate]);

  useEffect(() => {
    if (user?._id || user?.id) {
      fetchManagerHostels(user);
      checkOnboardingStatus();
    }
  }, [user, fetchManagerHostels, checkOnboardingStatus]);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const handleHostelSelect = async (hostelId) => {
    setSelectedHostelId(hostelId || null);

    if (!hostelId) {
      setHostel(null);
      return;
    }

    const existingHostel = hostels.find((h) => h._id === hostelId);
    if (existingHostel) {
      setHostel(existingHostel);
      await fetchHostelData(hostelId);
    } else {
      await fetchHostelData(hostelId);
    }
  };

  const handleAddHostelSuccess = (newHostel) => {
    setShowAddHostelAndRooms(false);
    setHostel(newHostel);
    setSelectedHostelId(newHostel._id);
    setHostels((prev) => {
      const exists = prev.some((h) => h._id === newHostel._id);
      return exists ? prev.map((h) => (h._id === newHostel._id ? newHostel : h)) : [newHostel, ...prev];
    });
    setActiveTab('hostels');
    // Refresh user data to update hostel_id
    const updatedUser = { ...user, hostel_id: newHostel._id };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    // Dispatch event to notify Overview component to refresh hostels list
    window.dispatchEvent(new Event('hostelsUpdated'));
  };

  const handleHostelUpdate = async (updatedHostel) => {
    // Refresh hostel data if it's the currently selected hostel
    if (updatedHostel && updatedHostel._id) {
      setHostels((prev) => {
        const exists = prev.some((h) => h._id === updatedHostel._id);
        if (exists) {
          return prev.map((h) => (h._id === updatedHostel._id ? updatedHostel : h));
        }
        return [updatedHostel, ...prev];
      });

      if (selectedHostelId === updatedHostel._id) {
        setHostel(updatedHostel);
        await fetchHostelData(updatedHostel._id);
      }
    } else {
      // If we receive a signal that hostels changed but no specific hostel was returned,
      // re-fetch to keep dropdown in sync.
      if (user) {
        await fetchManagerHostels(user);
      }
    }
  };

  // Handle tab changes - close any open forms/modals when switching tabs
  const handleTabChange = (newTab) => {
    // Close the add hostel form if it's open
    if (showAddHostelAndRooms) {
      setShowAddHostelAndRooms(false);
    }
    // Change the active tab
    setActiveTab(newTab);
  };

  const sidebarItems = [
    { 
      id: 'overview', 
      name: 'Overview', 
      icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z' 
    },
    { 
      id: 'hostels', 
      name: 'Manage Hostels', 
      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' 
    },
    { 
      id: 'rooms', 
      name: 'Manage Rooms', 
      icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' 
    },
    { 
      id: 'bookings', 
      name: 'Bookings', 
      icon: 'M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' 
    },
    { 
      id: 'issues', 
      name: 'Issues', 
      icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z' 
    },
    { 
      id: 'communication', 
      name: 'Messages', 
      icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' 
    },
    { 
      id: 'reports', 
      name: 'Reports', 
      icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' 
    },
    { 
      id: 'settings', 
      name: 'Settings', 
      icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z' 
    }
  ];

  const renderContent = () => {
    // Render all nested routes via Routes component
    return (
      <Routes>
        {/* Nested routes */}
        <Route path="/rooms/:hostelId" element={<ManagerRooms3DView />} />
        <Route path="/onboarding" element={<Onboarding />} />
        
        {/* Tab-based content */}
        <Route path="/" element={renderTabContent()} />
        <Route path="/*" element={renderTabContent()} />
      </Routes>
    );
  };

  const renderTabContent = () => {
    // If showing unified add hostel and rooms form
    if (showAddHostelAndRooms) {
      return (
        <AddHostelAndRooms
          onSuccess={handleAddHostelSuccess}
          onCancel={() => setShowAddHostelAndRooms(false)}
        />
      );
    }

    // Regular tab content
    switch (activeTab) {
      case 'overview':
        return (
          <Overview
            user={user}
            hostel={hostel}
            selectedHostelId={selectedHostelId}
            onHostelSelect={handleHostelSelect}
            onNavigateToHostels={() => handleTabChange('hostels')}
            onNavigateToTab={handleTabChange}
          />
        );
      case 'hostels':
        return <ManageHostels user={user} onAddHostel={() => setShowAddHostelAndRooms(true)} onHostelUpdate={handleHostelUpdate} onNavigateToTab={handleTabChange} />;
      case 'rooms':
        return <ManageRooms user={user} />;
      case 'bookings':
        return <Bookings user={user} hostel={hostel} />;
      case 'issues':
        return <Issues user={user} hostel={hostel} onNavigateToMessages={(student) => {
          handleTabChange('communication');
          // The Communication component will handle selecting the student conversation
          setTimeout(() => {
            const studentId = typeof student === 'object' ? (student._id || student.id) : student;
            window.dispatchEvent(new CustomEvent('selectStudentConversation', { 
              detail: { 
                studentId,
                student: typeof student === 'object' ? student : null
              } 
            }));
          }, 100);
        }} />;
      case 'communication':
        return <Communication user={user} hostel={hostel} />;
      case 'reports':
        return <Reports user={user} hostel={hostel} />;
      case 'settings':
        return (
          <Settings
            user={user}
            hostel={hostel}
            hostels={hostels}
            selectedHostelId={selectedHostelId}
            onHostelSelect={handleHostelSelect}
            onHostelUpdate={handleHostelUpdate}
          />
        );
      default:
        return <Overview user={user} hostel={hostel} onNavigateToHostels={() => handleTabChange('hostels')} onNavigateToTab={handleTabChange} />;
    }
  };

  return (
    <>
      <DashboardLayout
      user={user}
      sidebarItems={sidebarItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onLogout={handleLogout}
      loading={loading}
      error={error}
      onRetry={() => window.location.reload()}
      title={activeTab === 'overview' ? 'Dashboard Overview' : activeTab.replace('_', ' ')}
    >
      <div className="animate-fadeIn">
        {/* Onboarding Banner */}
        {onboardingStatus && !onboardingStatus.completed && 
         location.pathname !== '/manager-dashboard/onboarding' && (
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg p-4 mb-6 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h3 className="font-bold text-lg mb-1">Complete Your Onboarding</h3>
                <p className="text-blue-100 text-sm">
                  You're {onboardingStatus.progress}% complete. Finish setting up your account to start receiving bookings.
                </p>
                <div className="mt-2 w-full bg-blue-500 rounded-full h-2">
                  <div
                    className="bg-white h-2 rounded-full transition-all duration-500"
                    style={{ width: `${onboardingStatus.progress}%` }}
                  ></div>
                </div>
              </div>
              <button
                onClick={() => navigate('/manager-dashboard/onboarding')}
                className="ml-4 px-6 py-2 bg-white text-blue-600 rounded-lg hover:bg-blue-50 font-medium transition-colors"
              >
                Continue Setup
              </button>
            </div>
          </div>
        )}
        {renderContent()}
      </div>
      </DashboardLayout>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setShowLogoutConfirm(false)}
          />
          <div className="relative w-full max-w-md mx-4 rounded-2xl bg-white shadow-2xl border border-blue-100 overflow-hidden">
            <div className="px-6 pt-6 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 text-white flex items-center justify-center">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Confirm logout</h3>
                  <p className="text-sm text-gray-600">You will need to sign in again to access your dashboard.</p>
                </div>
              </div>
            </div>
            <div className="px-6 pb-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmLogout}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md hover:shadow-lg transition"
              >
                Yes, log out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ManagerDashboard;
