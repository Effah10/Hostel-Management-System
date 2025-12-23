import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const ReportIssue = ({ user: userProp }) => {
  const [user, setUser] = useState(userProp);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'plumbing',
    priority: 'medium',
    hostel_id: '',
    room_id: '',
    location: ''
  });
  const [hostels, setHostels] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingUser, setLoadingUser] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [userIssues, setUserIssues] = useState([]);

  // Get user from localStorage if not provided as prop, and update when prop changes
  useEffect(() => {
    const loadUser = () => {
      setLoadingUser(true);
      
      if (userProp) {
        // Normalize user object - handle both 'id' and '_id'
        const normalizedUser = {
          ...userProp,
          _id: userProp._id || userProp.id,
          id: userProp.id || userProp._id
        };
        setUser(normalizedUser);
        setLoadingUser(false);
      } else {
        const userData = localStorage.getItem('user');
        if (userData) {
          try {
            const parsedUser = JSON.parse(userData);
            // Normalize user object - handle both 'id' and '_id'
            const normalizedUser = {
              ...parsedUser,
              _id: parsedUser._id || parsedUser.id,
              id: parsedUser.id || parsedUser._id
            };
            setUser(normalizedUser);
          } catch (error) {
            console.error('Error parsing user data:', error);
          }
        }
        setLoadingUser(false);
      }
    };
    
    loadUser();
  }, [userProp]);

  useEffect(() => {
    if (user) {
      fetchHostels();
      fetchUserIssues();
    }
  }, [user]);

  useEffect(() => {
    if (formData.hostel_id) {
      fetchRooms(formData.hostel_id);
    }
  }, [formData.hostel_id]);

  const fetchHostels = async () => {
    try {
      const response = await api.get('/hostels');
      const hostelsData = response.data.data?.docs || response.data.data || response.data || [];
      setHostels(hostelsData);
      
      // Set default hostel if user has one assigned
      if (user?.hostel_id) {
        setFormData(prev => ({ ...prev, hostel_id: user.hostel_id }));
      }
    } catch (error) {
      console.error('Error fetching hostels:', error);
    }
  };

  const fetchRooms = async (hostelId) => {
    try {
      const response = await api.get(`/rooms/hostels/${hostelId}/rooms`);
      const roomsData = response.data.data?.docs || response.data.data || response.data || [];
      setRooms(roomsData);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    }
  };

  const fetchUserIssues = async () => {
    const userId = user?._id || user?.id;
    if (!userId) return;
    
    try {
      const response = await api.get('/issues');
      const issuesData = response.data.data?.docs || response.data.data || response.data || [];
      // Backend already filters by student_id, so we can use all issues
      setUserIssues(issuesData);
    } catch (error) {
      console.error('Error fetching user issues:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Get user ID (handle both 'id' and '_id' formats)
    let userId = user?._id || user?.id;
    
    // If still no user ID, try loading from localStorage
    if (!userId) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          const parsedUser = JSON.parse(userData);
          const normalizedUser = {
            ...parsedUser,
            _id: parsedUser._id || parsedUser.id,
            id: parsedUser.id || parsedUser._id
          };
          setUser(normalizedUser);
          userId = normalizedUser._id || normalizedUser.id;
        } catch (error) {
          console.error('Error parsing user:', error);
        }
      }
    }
    
    if (!userId) {
      setError('User information not available. Please refresh the page or log in again.');
      return;
    }

    if (!formData.hostel_id) {
      setError('Please select a hostel');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const issueData = {
        ...formData,
        location_details: formData.location || undefined,
        // Remove student_id as backend will use req.user.id
        // Remove status as backend will set it
      };

      const response = await api.post('/issues', issueData);
      if (response.data.success) {
        setSuccess('Issue reported successfully!');
        // Reset form but keep hostel_id if user has one
        const currentHostelId = user?.hostel_id || formData.hostel_id || '';
        setFormData({
          title: '',
          description: '',
          category: 'plumbing',
          priority: 'medium',
          hostel_id: currentHostelId,
          room_id: '',
          location: ''
        });
        setRooms([]); // Clear rooms when form resets
        fetchUserIssues();
      }
    } catch (error) {
      console.error('Error reporting issue:', error);
      setError('Failed to report issue: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      open: 'bg-red-100 text-red-800',
      in_progress: 'bg-yellow-100 text-yellow-800',
      resolved: 'bg-green-100 text-green-800',
      closed: 'bg-gray-100 text-gray-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getPriorityColor = (priority) => {
    const colors = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      urgent: 'bg-red-100 text-red-800'
    };
    return colors[priority] || 'bg-gray-100 text-gray-800';
  };

  const getCategoryIcon = (category) => {
    const icons = {
      plumbing: 'M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z',
      electrical: 'M13 10V3L4 14h7v7l9-11h-7z',
      furniture: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z',
      cleaning: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
      security: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
      noise: 'M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z',
      other: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
    };
    return icons[category] || icons.other;
  };

  // Show loading state while user is being loaded
  if (loadingUser) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Show error if user is not available after loading
  if (!user || (!user._id && !user.id)) {
    return (
      <div className="space-y-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-center">
            <svg className="h-5 w-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-red-800">Authentication Required</h3>
              <p className="text-sm text-red-600 mt-1">Please log in to report issues.</p>
              <button 
                onClick={() => window.location.href = '/login'} 
                className="mt-2 text-sm text-red-600 hover:text-red-500 underline"
              >
                Go to Login
              </button>
            </div>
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
          <h2 className="text-xl font-semibold text-gray-900">Report an Issue</h2>
          <p className="text-gray-600">Report maintenance issues or room problems</p>
        </div>
      </div>

      {/* Success/Error Messages */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-800">{success}</p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Report Issue Form */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Report New Issue</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Issue Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Brief description of the issue"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <textarea
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Detailed description of the issue"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="plumbing">Plumbing</option>
                    <option value="electrical">Electrical</option>
                    <option value="furniture">Furniture</option>
                    <option value="cleaning">Cleaning</option>
                    <option value="security">Security</option>
                    <option value="noise">Noise</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({...formData, priority: e.target.value})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Hostel</label>
                <select
                  required
                  value={formData.hostel_id}
                  onChange={(e) => setFormData({...formData, hostel_id: e.target.value, room_id: ''})}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a hostel</option>
                  {hostels.map((hostel) => (
                    <option key={hostel._id} value={hostel._id}>
                      {hostel.name}
                    </option>
                  ))}
                </select>
              </div>

              {formData.hostel_id && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Room (Optional)</label>
                  <select
                    value={formData.room_id}
                    onChange={(e) => setFormData({...formData, room_id: e.target.value})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Select a room (optional)</option>
                    {rooms.map((room) => (
                      <option key={room._id} value={room._id}>
                        Room {room.room_number} - {room.type}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700">Location Details</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({...formData, location: e.target.value})}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Specific location within the hostel (e.g., 2nd floor, common area)"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {loading ? 'Reporting...' : 'Report Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* User's Reported Issues */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">Your Reported Issues</h3>
            
            {userIssues.length === 0 ? (
              <div className="text-center py-8">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No issues reported</h3>
                <p className="mt-1 text-sm text-gray-500">You haven't reported any issues yet.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {userIssues.slice(0, 5).map((issue) => (
                  <div key={issue._id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center">
                        <div className="h-8 w-8 bg-gray-100 rounded-full flex items-center justify-center mr-3">
                          <svg className="h-4 w-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={getCategoryIcon(issue.category)} />
                          </svg>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-900">{issue.title}</h4>
                          <p className="text-xs text-gray-500">
                            {new Date(issue.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex space-x-1">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(issue.status)}`}>
                          {issue.status.replace('_', ' ')}
                        </span>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(issue.priority)}`}>
                          {issue.priority}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2">{issue.description}</p>
                  </div>
                ))}
                {userIssues.length > 5 && (
                  <p className="text-sm text-gray-500 text-center">
                    Showing 5 of {userIssues.length} issues
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportIssue;
