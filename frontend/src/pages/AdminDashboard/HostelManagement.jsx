import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const HostelManagement = () => {
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedHostel, setSelectedHostel] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, pending, approved, rejected
  const [processingAction, setProcessingAction] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    location: {
      address: '',
      city: '',
      state: '',
      pincode: ''
    },
    contact_info: {
      phone: '',
      email: ''
    },
    totalRooms: 0,
    amenities: []
  });

  const fetchHostels = async () => {
    try {
      setLoading(true);
      setError(null);
      let url = '/hostels';
      if (filterStatus !== 'all') {
        url += `?approval_status=${filterStatus}`;
      }
      const response = await api.get(url);
      const hostelsData = response.data.data?.docs || response.data.data || response.data || [];
      setHostels(hostelsData);
    } catch (error) {
      console.error('Error fetching hostels:', error);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHostels();
  }, [filterStatus]);

  const handleAddHostel = async (e) => {
    e.preventDefault();
    try {
      const response = await api.post('/hostels', formData);
      if (response.data.success) {
        setShowAddModal(false);
        setFormData({
          name: '',
          description: '',
          location: { address: '', city: '', state: '', pincode: '' },
          contact_info: { phone: '', email: '' },
          totalRooms: 0,
          amenities: []
        });
        fetchHostels();
        alert('Hostel added successfully!');
      }
    } catch (error) {
      console.error('Error adding hostel:', error);
      alert('Failed to add hostel: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleDeleteHostel = async () => {
    try {
      const response = await api.delete(`/hostels/${selectedHostel._id}`);
      if (response.data.success) {
        setShowDeleteModal(false);
        setSelectedHostel(null);
        fetchHostels();
        alert('Hostel deleted successfully!');
      }
    } catch (error) {
      console.error('Error deleting hostel:', error);
      alert('Failed to delete hostel: ' + (error.response?.data?.message || error.message));
    }
  };

  const openDeleteModal = (hostel) => {
    setSelectedHostel(hostel);
    setShowDeleteModal(true);
  };

  const openRejectModal = (hostel) => {
    setSelectedHostel(hostel);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const handleApproveHostel = async (hostelId) => {
    try {
      setProcessingAction(hostelId);
      const response = await api.put(`/hostels/${hostelId}/approve`);
      if (response.data.success) {
        alert('Hostel approved successfully!');
        fetchHostels();
      }
    } catch (error) {
      console.error('Error approving hostel:', error);
      alert('Failed to approve hostel: ' + (error.response?.data?.message || error.message));
    } finally {
      setProcessingAction(null);
    }
  };

  const handleRejectHostel = async () => {
    if (!rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      setProcessingAction(selectedHostel._id);
      const response = await api.put(`/hostels/${selectedHostel._id}/reject`, {
        rejection_reason: rejectionReason
      });
      if (response.data.success) {
        setShowRejectModal(false);
        setSelectedHostel(null);
        setRejectionReason('');
        alert('Hostel rejected successfully!');
        fetchHostels();
      }
    } catch (error) {
      console.error('Error rejecting hostel:', error);
      alert('Failed to reject hostel: ' + (error.response?.data?.message || error.message));
    } finally {
      setProcessingAction(null);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pending Approval' },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' }
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Hostel Management</h2>
          <p className="text-gray-600">Manage hostels and approve/reject listings</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Hostel
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {['all', 'pending', 'approved', 'rejected'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`${
                filterStatus === status
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize`}
            >
              {status === 'all' ? 'All Hostels' : `${status.charAt(0).toUpperCase() + status.slice(1)} Hostels`}
            </button>
          ))}
        </nav>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <p className="text-sm text-red-600 mt-1">{error}</p>
              <button
                onClick={fetchHostels}
                className="mt-2 text-sm text-red-600 hover:text-red-500 underline"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hostels List */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">All Hostels</h3>
          {hostels.length === 0 ? (
            <div className="text-center py-8">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">No hostels</h3>
              <p className="mt-1 text-sm text-gray-500">Get started by adding a new hostel.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {hostels.map((hostel) => (
                <div key={hostel._id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition duration-200">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <h4 className="text-lg font-medium text-gray-900">{hostel.name}</h4>
                      <div className="mt-1">
                        {getStatusBadge(hostel.approval_status)}
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      {hostel.approval_status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleApproveHostel(hostel._id)}
                            disabled={processingAction === hostel._id}
                            className="text-green-600 hover:text-green-800 disabled:opacity-50"
                            title="Approve Hostel"
                          >
                            {processingAction === hostel._id ? (
                              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            ) : (
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                          <button
                            onClick={() => openRejectModal(hostel)}
                            disabled={processingAction === hostel._id}
                            className="text-red-600 hover:text-red-800 disabled:opacity-50"
                            title="Reject Hostel"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => openDeleteModal(hostel)}
                        className="text-red-600 hover:text-red-800"
                        title="Delete Hostel"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-2 line-clamp-2">{hostel.description}</p>
                  <div className="space-y-1 text-sm text-gray-500">
                    <p><span className="font-medium">Location:</span> {hostel.location?.city}, {hostel.location?.state}</p>
                    <p><span className="font-medium">Rooms:</span> {hostel.totalRooms}</p>
                    <p><span className="font-medium">Manager:</span> {hostel.manager_id?.name || 'N/A'}</p>
                    <p><span className="font-medium">Contact:</span> {hostel.contact_info?.phone}</p>
                    {hostel.approval_status === 'approved' && hostel.approved_at && (
                      <p><span className="font-medium">Approved:</span> {new Date(hostel.approved_at).toLocaleDateString()}</p>
                    )}
                    {hostel.approval_status === 'rejected' && hostel.rejection_reason && (
                      <p className="text-red-600"><span className="font-medium">Reason:</span> {hostel.rejection_reason}</p>
                    )}
                    <p><span className="font-medium">Active:</span> 
                      <span className={`ml-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        hostel.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {hostel.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Hostel Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Add New Hostel</h3>
              <form onSubmit={handleAddHostel} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Hostel Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Description</label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    rows={3}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">City</label>
                    <input
                      type="text"
                      required
                      value={formData.location.city}
                      onChange={(e) => setFormData({...formData, location: {...formData.location, city: e.target.value}})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">State</label>
                    <input
                      type="text"
                      required
                      value={formData.location.state}
                      onChange={(e) => setFormData({...formData, location: {...formData.location, state: e.target.value}})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Address</label>
                  <input
                    type="text"
                    required
                    value={formData.location.address}
                    onChange={(e) => setFormData({...formData, location: {...formData.location, address: e.target.value}})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Pincode</label>
                  <input
                    type="text"
                    required
                    value={formData.location.pincode}
                    onChange={(e) => setFormData({...formData, location: {...formData.location, pincode: e.target.value}})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone</label>
                    <input
                      type="tel"
                      required
                      value={formData.contact_info.phone}
                      onChange={(e) => setFormData({...formData, contact_info: {...formData.contact_info, phone: e.target.value}})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <input
                      type="email"
                      required
                      value={formData.contact_info.email}
                      onChange={(e) => setFormData({...formData, contact_info: {...formData.contact_info, email: e.target.value}})}
                      className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Total Rooms</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.totalRooms}
                    onChange={(e) => setFormData({...formData, totalRooms: parseInt(e.target.value)})}
                    className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
                  >
                    Add Hostel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Reject Hostel Modal */}
      {showRejectModal && selectedHostel && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 text-center mb-2">Reject Hostel</h3>
              <p className="text-sm text-gray-500 text-center mb-4">
                Are you sure you want to reject "{selectedHostel.name}"? Please provide a reason.
              </p>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Rejection Reason</label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  rows={4}
                  required
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Please provide a reason for rejection..."
                />
              </div>
              <div className="flex justify-center space-x-3">
                <button
                  onClick={() => {
                    setShowRejectModal(false);
                    setSelectedHostel(null);
                    setRejectionReason('');
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRejectHostel}
                  disabled={!rejectionReason.trim() || processingAction === selectedHostel._id}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {processingAction === selectedHostel._id ? 'Rejecting...' : 'Reject Hostel'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mt-4">Delete Hostel</h3>
              <p className="text-sm text-gray-500 mt-2">
                Are you sure you want to delete "{selectedHostel?.name}"? This action cannot be undone.
              </p>
              <div className="flex justify-center space-x-3 mt-6">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteHostel}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HostelManagement;
