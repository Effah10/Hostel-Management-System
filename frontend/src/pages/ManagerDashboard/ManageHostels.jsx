import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import EditHostelModal from './EditHostelModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const ManageHostels = ({ user, onAddHostel, onHostelUpdate, onNavigateToTab }) => {
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingHostel, setEditingHostel] = useState(null);
  const [deletingHostel, setDeletingHostel] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchHostels();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchHostels = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch hostels managed by this user
      const response = await api.get(`/hostels?manager_id=${user.id}`);
      
      if (response.data.success) {
        const hostelData = response.data.data?.docs || response.data.data || [];
        setHostels(hostelData);
      }
    } catch (err) {
      console.error('Error fetching hostels:', err);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  const handleEditHostel = (hostel) => {
    setEditingHostel(hostel);
  };

  const handleDeleteHostel = (hostel) => {
    setDeletingHostel(hostel);
  };

  const handleEditSuccess = async (updatedHostel) => {
    setHostels(prev => prev.map(hostel => 
      hostel._id === updatedHostel._id ? updatedHostel : hostel
    ));
    setEditingHostel(null);
    showToast('Hostel updated successfully!', 'success');
    
    // Notify parent to refresh hostel data
    if (onHostelUpdate) {
      await onHostelUpdate(updatedHostel);
    }
    
    // Dispatch event to notify Overview component to refresh hostels list
    window.dispatchEvent(new Event('hostelsUpdated'));
  };

  const handleDeleteSuccess = (deletedHostelId) => {
    setHostels(prev => prev.filter(hostel => hostel._id !== deletedHostelId));
    setDeletingHostel(null);
    showToast('Hostel deleted successfully!', 'success');
    
    // Dispatch event to notify Overview component to refresh hostels list
    window.dispatchEvent(new Event('hostelsUpdated'));
  };

  const showToast = (message, type) => {
    setToast({ message, type });
  };

  const closeToast = () => {
    setToast(null);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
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
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={closeToast}
        />
      )}

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Manage Hostels</h2>
          <p className="text-gray-600 mt-1">View, edit, and delete your hostel listings</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onAddHostel}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-medium transition-all flex items-center gap-2 shadow-lg hover:shadow-xl"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Hostel & Rooms
          </button>
        </div>
      </div>

      {/* Empty State */}
      {hostels.length === 0 ? (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <div className="max-w-md mx-auto">
            <svg className="mx-auto h-24 w-24 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Hostels Yet</h3>
            <p className="text-gray-600 mb-6">
              Start by adding your first hostel to the platform. It's quick and easy!
            </p>
            <button
              onClick={onAddHostel}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 font-medium transition-all inline-flex items-center gap-2"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Your First Hostel
            </button>
          </div>
        </div>
      ) : (
        /* Hostels Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {hostels.map((hostel) => (
            <div
              key={hostel._id}
              className="group bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300 hover:scale-105"
            >
              {/* Hostel Image */}
              <div className="h-48 bg-gradient-to-br from-blue-100 to-blue-200 relative overflow-hidden">
                {(() => {
                  const primaryImageUrl = getPrimaryImageUrl(hostel.images);
                  
                  return primaryImageUrl ? (
                    <img
                      src={primaryImageUrl}
                      alt={hostel.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = 'none';
                        const fallback = e.target.parentElement.querySelector('.image-fallback');
                        if (fallback) fallback.style.display = 'flex';
                      }}
                    />
                  ) : null;
                })()}
                <div className="image-fallback w-full h-full flex items-center justify-center" style={{ display: hostel.images?.length > 0 ? 'none' : 'flex' }}>
                  <svg className="h-16 w-16 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                
                {/* Status Badge */}
                <div className="absolute top-3 right-3">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    hostel.is_active
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {hostel.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Hostel Details */}
              <div className="p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                  {hostel.name}
                </h3>

                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {hostel.description}
                </p>

                {/* Location */}
                <div className="flex items-center text-sm text-gray-500 mb-3">
                  <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {hostel.location?.city}, {hostel.location?.state}
                </div>

                {/* Associated School */}
                {hostel.associated_school && (
                  <div className="flex items-center text-sm text-gray-500 mb-3">
                    <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                    </svg>
                    {hostel.associated_school}
                  </div>
                )}

                {/* Stats */}
                <div className={`grid ${hostel.use_semester_pricing ? 'grid-cols-3' : 'grid-cols-2'} gap-3 mb-4`}>
                  <div className="bg-blue-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-blue-600">{hostel.totalRooms}</div>
                    <div className="text-xs text-gray-600">Total Rooms</div>
                  </div>
                  {hostel.use_semester_pricing && (
                    <div className="bg-green-50 rounded-lg p-3">
                      <div className="text-2xl font-bold text-green-600">
                        {hostel.price_per_room?.currency === 'GHS' ? '₵' : '$'}
                        {hostel.price_per_room?.semester?.toLocaleString() || 'N/A'}
                      </div>
                      <div className="text-xs text-gray-600">Semester Rate</div>
                    </div>
                  )}
                  <div className="bg-green-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-green-600">
                      {hostel.price_per_room?.currency === 'GHS' ? '₵' : '$'}
                      {hostel.price_per_room?.yearly?.toLocaleString() || 'N/A'}
                    </div>
                    <div className="text-xs text-gray-600">Yearly Rate</div>
                  </div>
                </div>

                {/* Amenities Preview */}
                {hostel.amenities && hostel.amenities.length > 0 && (
                  <div className="mb-4">
                    <div className="flex flex-wrap gap-1">
                      {hostel.amenities.slice(0, 3).map((amenity, index) => (
                        <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {amenity.name}
                        </span>
                      ))}
                      {hostel.amenities.length > 3 && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          +{hostel.amenities.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col gap-2 pt-4 border-t">
                  <button 
                    onClick={() => onNavigateToTab && onNavigateToTab('rooms')}
                    className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all text-sm font-medium flex items-center justify-center gap-2"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                    </svg>
                    Manage Rooms
                  </button>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleEditHostel(hostel)}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center justify-center gap-2"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Edit
                    </button>
                    <button 
                      onClick={() => handleDeleteHostel(hostel)}
                      className="px-4 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingHostel && (
        <EditHostelModal
          hostel={editingHostel}
          onClose={() => setEditingHostel(null)}
          onSuccess={handleEditSuccess}
          onError={(message) => showToast(message, 'error')}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingHostel && (
        <DeleteConfirmationModal
          hostel={deletingHostel}
          onClose={() => setDeletingHostel(null)}
          onSuccess={handleDeleteSuccess}
          onError={(message) => showToast(message, 'error')}
        />
      )}
    </div>
  );
};

export default ManageHostels;
