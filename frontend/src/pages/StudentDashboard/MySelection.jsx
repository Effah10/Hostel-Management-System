import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const MySelection = () => {
  const navigate = useNavigate();
  const [selections, setSelections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [bookingModal, setBookingModal] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    room_id: '',
    check_in: '',
    check_out: '',
    duration_semesters: 1,
    special_requests: '',
    phone: '',
    full_name: '',
    gender: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [roomOccupants, setRoomOccupants] = useState([]);
  const [loadingOccupants, setLoadingOccupants] = useState(false);

  useEffect(() => {
    fetchSelections();
  }, []);

  // Listen for room updates from manager dashboard
  useEffect(() => {
    const handleRoomsUpdated = () => {
      fetchSelections();
    };

    window.addEventListener('roomsUpdated', handleRoomsUpdated);
    return () => {
      window.removeEventListener('roomsUpdated', handleRoomsUpdated);
    };
  }, []);

  const fetchSelections = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/selections');
      setSelections(response.data.data || []);
    } catch (error) {
      console.error('Error fetching selections:', error);
      setError('Failed to load your selections');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveSelection = async (selectionId) => {
    if (!window.confirm('Are you sure you want to remove this hostel from your selection?')) {
      return;
    }

    try {
      await api.delete(`/selections/${selectionId}`);
      fetchSelections();
      showToast('Hostel removed from selection', 'success');
    } catch (error) {
      console.error('Error removing selection:', error);
      showToast('Failed to remove selection', 'error');
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
  };

  const closeToast = () => {
    setToast(null);
  };

  const handleOpenBookingModal = async (selection, room) => {
    if (!selection?.hostel_id) {
      showToast('Hostel information for this selection is unavailable. Please remove it and pick another hostel.', 'error');
      return;
    }

    setBookingModal({ selection, room });
    setBookingForm({
      room_id: room._id,
      check_in: '',
      check_out: '',
      duration_semesters: 1,
      special_requests: '',
      phone: '',
      full_name: '',
      gender: ''
    });
    
    // Fetch current occupants for "Know Your Roommate" feature
    await fetchRoomOccupants(selection.hostel_id?._id, room._id);
  };

  const fetchRoomOccupants = async (hostelId, roomId) => {
    if (!hostelId || !roomId) {
      setRoomOccupants([]);
      return;
    }

    try {
      setLoadingOccupants(true);
      // Use a public endpoint or allow viewing before booking
      const response = await api.get(`/rooms/${roomId}`);
      if (response.data.success && response.data.data) {
        const room = response.data.data;
        if (room.occupants && room.occupants.length > 0) {
          setRoomOccupants(room.occupants);
        } else {
          setRoomOccupants([]);
        }
      }
    } catch (err) {
      console.error('Error fetching room occupants:', err);
      // If endpoint doesn't exist or requires auth, try alternative
      try {
        const roomResponse = await api.get(`/rooms/hostels/${hostelId}/rooms`);
        const rooms = roomResponse.data.data || [];
        const selectedRoom = rooms.find(r => r._id === roomId);
        if (selectedRoom && selectedRoom.occupants) {
          setRoomOccupants(selectedRoom.occupants);
        } else {
          setRoomOccupants([]);
        }
      } catch (err2) {
        console.error('Error fetching room occupants (fallback):', err2);
        setRoomOccupants([]);
      }
    } finally {
      setLoadingOccupants(false);
    }
  };

  const handleBookingFormChange = (e) => {
    const { name, value } = e.target;
    setBookingForm(prev => ({
      ...prev,
      [name]: value
    }));

    // Auto-calculate check-out date when duration changes
    // Auto-calculate check-out date when check-in or duration changes
    if ((name === 'check_in' || name === 'duration_semesters') && bookingModal?.selection?.hostel_id) {
      const checkInDate = name === 'check_in' ? new Date(value) : new Date(bookingForm.check_in);
      const duration = name === 'duration_semesters' ? parseInt(value) : parseInt(bookingForm.duration_semesters);
      
      if (checkInDate && !isNaN(checkInDate.getTime()) && duration) {
        const checkOut = new Date(checkInDate);
        const useSemester = bookingModal.selection.hostel_id.use_semester_pricing;
        
        if (useSemester) {
          checkOut.setMonth(checkOut.getMonth() + duration * 6);
        } else {
          checkOut.setFullYear(checkOut.getFullYear() + duration);
        }
        
        setBookingForm(prev => ({
          ...prev,
          check_out: checkOut.toISOString().split('T')[0]
        }));
      }
    }
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    
    if (!bookingForm.check_in || !bookingForm.check_out) {
      alert('Please fill in all required fields');
      return;
    }

    if (!bookingForm.full_name || bookingForm.full_name.trim().length < 2) {
      alert('Please enter your full name (at least 2 characters)');
      return;
    }

    if (!bookingForm.phone || bookingForm.phone.trim().length < 10) {
      alert('Please enter a valid phone number');
      return;
    }

    if (!bookingForm.gender) {
      alert('Please select your gender');
      return;
    }

    try {
      setSubmitting(true);
      
      const bookingData = {
        hostel_id: bookingModal.selection.hostel_id._id,
        room_id: bookingForm.room_id,
        booking_dates: {
          check_in: bookingForm.check_in,
          check_out: bookingForm.check_out,
          duration_semesters: parseInt(bookingForm.duration_semesters)
        },
        special_requests: bookingForm.special_requests,
        // Include name, phone, and gender for validation
        full_name: bookingForm.full_name.trim(),
        phone: bookingForm.phone.trim(),
        gender: bookingForm.gender
      };

      await api.post('/bookings', bookingData);
      
      showToast('Booking created successfully! Please proceed to payment.', 'success');
      setBookingModal(null);
      
      // Remove from selection after booking
      await api.delete(`/selections/${bookingModal.selection._id}`);
      fetchSelections();
      
      // Redirect to bookings page
      navigate('/student/bookings');
    } catch (error) {
      console.error('Error creating booking:', error);
      showToast(error.response?.data?.message || 'Failed to create booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const getRoomTypeColor = (type) => {
    const colors = {
      single: 'bg-blue-100 text-blue-800',
      double: 'bg-green-100 text-green-800',
      triple: 'bg-yellow-100 text-yellow-800',
      quad: 'bg-purple-100 text-purple-800',
      dormitory: 'bg-red-100 text-red-800'
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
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
          <svg className="h-5 w-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button onClick={fetchSelections} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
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
          <h2 className="text-2xl font-bold text-gray-900">🛒 My Selection</h2>
          <p className="text-gray-600 mt-1">Your saved hostels and ready to book</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Selected Hostels</p>
          <p className="text-2xl font-bold text-blue-600">{selections.length}</p>
        </div>
      </div>

      {selections.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <svg className="mx-auto h-20 w-20 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Your selection is empty</h3>
          <p className="text-gray-600 mb-6">Start adding hostels to your selection to book them later.</p>
          <button
            onClick={() => navigate('/student-dashboard')}
            className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 font-medium transition-all gap-2"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            Browse Hostels
          </button>
        </div>
      ) : (
        /* Selections Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {selections.map((selection) => {
            const hostel = selection.hostel_id;
            const rooms = selection.rooms || [];
            const primaryImageUrl = getPrimaryImageUrl(hostel?.images);
            const hostelName = hostel?.name || 'Hostel information unavailable';

            if (!hostel) {
              return (
                <div key={selection._id} className="bg-white rounded-xl shadow-lg border border-yellow-200 overflow-hidden">
                  <div className="p-6">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center text-yellow-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">Hostel Unavailable</h3>
                        <p className="text-sm text-gray-600 mt-1">
                          The hostel associated with this selection no longer exists or has been unpublished. Please remove it and choose another hostel.
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => fetchSelections()}
                        className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition duration-200 text-sm font-medium"
                      >
                        Refresh
                      </button>
                      <button
                        onClick={() => handleRemoveSelection(selection._id)}
                        className="px-4 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition duration-200 text-sm font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div key={selection._id} className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all">
                {/* Hostel Image */}
                <div className="h-48 bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center relative overflow-hidden">
                  {primaryImageUrl ? (
                    <img 
                      src={primaryImageUrl} 
                      alt={hostelName} 
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = 'none';
                        const fallback = e.target.parentElement.querySelector('.image-fallback');
                        if (fallback) fallback.style.display = 'flex';
                      }}
                    />
                  ) : null}
                  <div className="image-fallback w-full h-full flex items-center justify-center absolute inset-0" style={{ display: primaryImageUrl ? 'none' : 'flex' }}>
                    <svg className="h-16 w-16 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <div className="absolute top-3 right-3 bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
                    In Selection
                  </div>
                </div>

                <div className="p-6">
                  {/* Hostel Info */}
                  <div className="mb-4">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{hostelName}</h3>
                    <div className="flex items-center text-gray-600 text-sm mb-2">
                      <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {hostel.location?.city || 'City unknown'}, {hostel.location?.state || 'State unknown'}
                    </div>
                    <p className="text-gray-600 text-sm line-clamp-2">{hostel.description || 'No description available for this hostel.'}</p>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-blue-50 rounded-lg p-3">
                      <p className="text-xs text-gray-600">Available Rooms</p>
                      <p className="text-lg font-bold text-blue-600">{selection.available_rooms || 0}</p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3">
                      <p className="text-xs text-gray-600">Added On</p>
                      <p className="text-sm font-semibold text-gray-900">
                        {new Date(selection.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {/* Available Rooms */}
                  {rooms.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-semibold text-gray-900 mb-2">Available Rooms:</h4>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {rooms.map((room) => (
                          <div key={room._id} className="border border-gray-200 rounded-lg p-3 hover:border-blue-400 transition-colors">
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <p className="font-semibold text-gray-900">Room {room.room_number}</p>
                                <p className="text-xs text-gray-500">Floor {room.floor}</p>
                              </div>
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRoomTypeColor(room.type)}`}>
                                {room.type.charAt(0).toUpperCase() + room.type.slice(1)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <div className="text-xs text-gray-600">
                                <span>{room.available_slots}/{room.capacity} bed {room.available_slots === 1 ? 'space' : 'spaces'} available</span>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-bold text-blue-600">
                                  {hostel.use_semester_pricing 
                                    ? `GHS ${room.price?.semester?.toLocaleString()}/semester`
                                    : `GHS ${room.price?.yearly?.toLocaleString()}/year`}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleOpenBookingModal(selection, room)}
                              className="w-full mt-2 bg-green-500 text-white py-1.5 px-3 rounded-lg hover:bg-green-600 transition duration-200 font-medium text-sm"
                            >
                              Book This Room
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Notes */}
                  {selection.notes && (
                    <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <p className="text-xs font-medium text-gray-700 mb-1">Your Notes:</p>
                      <p className="text-sm text-gray-600">{selection.notes}</p>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => navigate(`/student/hostel/${selection.hostel_id._id}`)}
                      className="flex-1 text-center bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition duration-200 font-medium text-sm"
                    >
                      View Details
                    </button>
                    <button
                      onClick={() => handleRemoveSelection(selection._id)}
                      className="px-4 py-2 border-2 border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition duration-200 font-medium text-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Modal */}
      {bookingModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-green-600 to-blue-600 px-6 py-4 flex justify-between items-center rounded-t-xl flex-shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white">Book Room {bookingModal.room.room_number}</h3>
                <p className="text-green-100 text-sm">{bookingModal.selection.hostel_id.name}</p>
              </div>
              <button
                onClick={() => setBookingModal(null)}
                className="text-white hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content - Scrollable */}
            <div className="overflow-y-auto flex-1">
              <form onSubmit={handleSubmitBooking} className="p-6">
              {/* Room Details Summary */}
              <div className="bg-blue-50 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Room Type</p>
                    <p className="font-semibold text-gray-900 capitalize">{bookingModal.room.type}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Capacity</p>
                    <p className="font-semibold text-gray-900">{bookingModal.room.capacity} persons</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Available Bed Space</p>
                    <p className="font-semibold text-green-600">{bookingModal.room.available_slots} bed {bookingModal.room.available_slots === 1 ? 'space' : 'spaces'}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">{bookingModal.selection?.hostel_id?.use_semester_pricing ? 'Semester Rate' : 'Yearly Rate'}</p>
                    <p className="font-bold text-blue-600">
                      GHS {bookingModal.selection?.hostel_id?.use_semester_pricing 
                        ? bookingModal.room.price?.semester?.toLocaleString()
                        : bookingModal.room.price?.yearly?.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Booking Form */}
              <div className="space-y-4">
                {/* Personal Information Section */}
                <div className="bg-blue-50 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Personal Information</h4>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="full_name"
                        value={bookingForm.full_name}
                        onChange={handleBookingFormChange}
                        placeholder="Enter your full name"
                        required
                        minLength={2}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      <p className="text-xs text-gray-500 mt-1">Required for booking verification</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Phone Number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          value={bookingForm.phone}
                          onChange={handleBookingFormChange}
                          placeholder="e.g., 0241234567 or +233241234567"
                          required
                          minLength={10}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <p className="text-xs text-gray-500 mt-1">Required for contact and uniqueness</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Gender <span className="text-red-500">*</span>
                        </label>
                        <select
                          name="gender"
                          value={bookingForm.gender}
                          onChange={handleBookingFormChange}
                          required
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">Select your gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-1">Required for room assignment</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Know Your Roommate Section */}
                {roomOccupants.length > 0 && (
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-2 mb-3">
                      <svg className="h-5 w-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      <h4 className="font-semibold text-gray-900">Know Your Roommates</h4>
                    </div>
                    {loadingOccupants ? (
                      <p className="text-sm text-gray-600">Loading roommates...</p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm text-gray-700 mb-2">
                          This room currently has {roomOccupants.length} {roomOccupants.length === 1 ? 'occupant' : 'occupants'}:
                        </p>
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                          {roomOccupants.map((occupant, index) => (
                            <div key={occupant._id || index} className="flex items-center gap-3 bg-white rounded-lg p-2 border border-purple-200">
                              <div className="w-8 h-8 bg-purple-200 rounded-full flex items-center justify-center text-purple-700 font-semibold text-sm">
                                {occupant.name ? occupant.name.charAt(0).toUpperCase() : '?'}
                              </div>
                              <div className="flex-1">
                                <p className="text-sm font-medium text-gray-900">{occupant.name || 'Unknown'}</p>
                                {occupant.email && (
                                  <p className="text-xs text-gray-500">{occupant.email}</p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-purple-700 mt-2">
                          💡 You'll be sharing this room with {roomOccupants.length === 1 ? 'this person' : 'these people'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {roomOccupants.length === 0 && !loadingOccupants && bookingModal?.room && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                    <p className="text-sm text-green-800">
                      ✅ This room is currently empty. You'll be the first occupant!
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Check-in Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="check_in"
                      value={bookingForm.check_in}
                      onChange={handleBookingFormChange}
                      min={new Date().toISOString().split('T')[0]}
                      required
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {bookingModal.selection?.hostel_id?.use_semester_pricing ? 'Duration (Semesters)' : 'Duration (Years)'} <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="duration_semesters"
                      value={bookingForm.duration_semesters}
                      onChange={handleBookingFormChange}
                      required
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      {bookingModal.selection?.hostel_id?.use_semester_pricing ? (
                        [1, 2, 3, 4].map(semesters => (
                          <option key={semesters} value={semesters}>
                            {semesters} {semesters === 1 ? 'Semester' : 'Semesters'}
                          </option>
                        ))
                      ) : (
                        [1, 2, 3, 4].map(years => (
                          <option key={years} value={years}>
                            {years} {years === 1 ? 'Year' : 'Years'}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Check-out Date
                  </label>
                  <input
                    type="date"
                    name="check_out"
                    value={bookingForm.check_out}
                    readOnly
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Special Requests (Optional)
                  </label>
                  <textarea
                    name="special_requests"
                    value={bookingForm.special_requests}
                    onChange={handleBookingFormChange}
                    rows="3"
                    placeholder="Any special requirements or preferences..."
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* Pricing Summary */}
                {bookingForm.duration_semesters && bookingModal.selection?.hostel_id && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 mb-2">Pricing Summary</h4>
                    <div className="space-y-1 text-sm">
                      {bookingModal.selection.hostel_id.use_semester_pricing ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Semester Rate:</span>
                            <span className="font-medium">GHS {bookingModal.room.price?.semester?.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Duration:</span>
                            <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Semester' : 'Semesters'}</span>
                          </div>
                          <div className="flex justify-between pt-2 border-t border-green-300">
                            <span className="font-semibold text-gray-900">Total Amount:</span>
                            <span className="font-bold text-green-600 text-lg">
                              GHS {(bookingModal.room.price?.semester * bookingForm.duration_semesters).toLocaleString()}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Yearly Rate:</span>
                            <span className="font-medium">GHS {bookingModal.room.price?.yearly?.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Duration:</span>
                            <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Year' : 'Years'}</span>
                          </div>
                          <div className="flex justify-between pt-2 border-t border-green-300">
                            <span className="font-semibold text-gray-900">Total Amount:</span>
                            <span className="font-bold text-green-600 text-lg">
                              GHS {(bookingModal.room.price?.yearly * bookingForm.duration_semesters).toLocaleString()}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Important Notice */}
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex items-start">
                    <svg className="h-5 w-5 text-yellow-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                    <div className="text-xs text-yellow-800">
                      <p className="font-semibold mb-1">Important:</p>
                      <p>You'll have 48 hours to complete payment after booking. Please upload payment proof to confirm your booking.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setBookingModal(null)}
                  className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-600 text-white rounded-lg hover:from-green-700 hover:to-blue-700 font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Creating Booking...' : 'Confirm Booking'}
                </button>
              </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MySelection;

