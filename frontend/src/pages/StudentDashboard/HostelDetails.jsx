import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const HostelDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hostel, setHostel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [addingToSelection, setAddingToSelection] = useState(false);
  const [inSelection, setInSelection] = useState(false);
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

  const fetchHostelDetails = useCallback(async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const [hostelResponse, roomsResponse] = await Promise.allSettled([
        api.get(`/hostels/${id}`),
        api.get(`/rooms?hostel_id=${id}`)
      ]);

      if (hostelResponse.status === 'fulfilled') {
        setHostel(hostelResponse.value.data.data);
      } else {
        throw new Error('Failed to fetch hostel details');
      }

      if (roomsResponse.status === 'fulfilled') {
        const roomsData = roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || [];
        setRooms(roomsData);
      }
    } catch (error) {
      console.error('Error fetching hostel details:', error);
      setError('Failed to load hostel details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const checkSelection = useCallback(async () => {
    if (!id) return;
    
    try {
      const response = await api.get('/selections');
      const selections = response.data.data || [];
      const isSelected = selections.some(sel => 
        sel.hostel_id?._id === id || sel.hostel_id === id
      );
      setInSelection(isSelected);
    } catch (error) {
      console.error('Error checking selection:', error);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      fetchHostelDetails();
      checkSelection();
    }
  }, [id, fetchHostelDetails, checkSelection]);

  // Listen for room updates from manager dashboard
  useEffect(() => {
    const handleRoomsUpdated = () => {
      if (id) {
        fetchHostelDetails();
      }
    };

    window.addEventListener('roomsUpdated', handleRoomsUpdated);
    return () => {
      window.removeEventListener('roomsUpdated', handleRoomsUpdated);
    };
  }, [id, fetchHostelDetails]);

  const handleAddToSelection = async () => {
    try {
      setAddingToSelection(true);
      await api.post('/selections', { hostel_id: id });
      setInSelection(true);
      showToast('Hostel added to your selection!', 'success');
    } catch (error) {
      console.error('Error adding to selection:', error);
      showToast(error.response?.data?.message || 'Failed to add to selection', 'error');
    } finally {
      setAddingToSelection(false);
    }
  };

  const handleRemoveFromSelection = async () => {
    try {
      await api.delete(`/selections/hostel/${id}`);
      setInSelection(false);
      showToast('Hostel removed from your selection', 'success');
    } catch (error) {
      console.error('Error removing from selection:', error);
      showToast('Failed to remove from selection', 'error');
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
  };

  const closeToast = () => {
    setToast(null);
  };

  const getAvailableRooms = () => {
    return rooms.filter(room => room.is_available && room.available_slots > 0);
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

  const handleOpenBookingModal = async (room) => {
    if (!hostel) {
      showToast('Hostel information is unavailable.', 'error');
      return;
    }

    setBookingModal({ room, hostel });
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
    await fetchRoomOccupants(hostel._id, room._id);
  };

  const fetchRoomOccupants = async (hostelId, roomId) => {
    if (!hostelId || !roomId) return;
    
    try {
      setLoadingOccupants(true);
      const response = await api.get(`/roommates/hostels/${hostelId}/rooms/${roomId}/roommates`);
      setRoomOccupants(response.data.data?.roommates || []);
    } catch (error) {
      console.error('Error fetching room occupants:', error);
      setRoomOccupants([]);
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

    // Auto-calculate check-out date when check-in or duration changes
    if ((name === 'check_in' || name === 'duration_semesters') && bookingModal?.hostel) {
      const checkInDate = name === 'check_in' ? new Date(value) : new Date(bookingForm.check_in);
      const duration = name === 'duration_semesters' ? parseInt(value) : parseInt(bookingForm.duration_semesters);
      
      if (checkInDate && !isNaN(checkInDate.getTime()) && duration) {
        const checkOut = new Date(checkInDate);
        const useSemester = bookingModal.hostel.use_semester_pricing;
        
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
      showToast('Please fill in all required fields', 'error');
      return;
    }

    if (!bookingForm.full_name || bookingForm.full_name.trim().length < 2) {
      showToast('Please enter your full name (at least 2 characters)', 'error');
      return;
    }

    if (!bookingForm.phone || bookingForm.phone.trim().length < 10) {
      showToast('Please enter a valid phone number', 'error');
      return;
    }

    if (!bookingForm.gender) {
      showToast('Please select your gender', 'error');
      return;
    }

    try {
      setSubmitting(true);
      
      const bookingData = {
        hostel_id: bookingModal.hostel._id,
        room_id: bookingForm.room_id,
        booking_dates: {
          check_in: bookingForm.check_in,
          check_out: bookingForm.check_out,
          duration_semesters: parseInt(bookingForm.duration_semesters)
        },
        special_requests: bookingForm.special_requests,
        full_name: bookingForm.full_name.trim(),
        phone: bookingForm.phone.trim(),
        gender: bookingForm.gender
      };

      await api.post('/bookings', bookingData);
      
      showToast('Booking created successfully! Please proceed to payment.', 'success');
      setBookingModal(null);
      
      // Refresh hostel details to update room availability
      fetchHostelDetails();
      
      // Redirect to bookings page
      navigate('/student-dashboard/bookings');
    } catch (error) {
      console.error('Error creating booking:', error);
      showToast(error.response?.data?.message || 'Failed to create booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !hostel) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error || 'Hostel not found'}</p>
            <button onClick={() => navigate('/student-dashboard')} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
              Back to Hostels
            </button>
          </div>
        </div>
      </div>
    );
  }

  const availableRooms = getAvailableRooms();
  const currency = hostel.price_per_room?.currency || 'GHS';
  const currencySymbol = currency === 'GHS' ? '₵' : '$';
  const paymentInfo = hostel.payment_info || {};
  const hasPaymentInfo = Boolean(
    paymentInfo.bank_name ||
    paymentInfo.account_name ||
    paymentInfo.account_number ||
    paymentInfo.mobile_money ||
    paymentInfo.instructions
  );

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

      {/* Back Button */}
      <button
        onClick={() => navigate('/student-dashboard')}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Hostels
      </button>

      {/* Hostel Header */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        {/* Hero Image */}
        <div className="h-64 md:h-80 bg-gradient-to-br from-blue-100 to-purple-100 relative overflow-hidden">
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
          <div className="image-fallback w-full h-full flex items-center justify-center absolute inset-0" style={{ display: hostel.images?.length > 0 ? 'none' : 'flex' }}>
            <svg className="h-24 w-24 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          
          {/* Selection Badge */}
          {inSelection && (
            <div className="absolute top-4 right-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              In Your Selection
            </div>
          )}
        </div>

        {/* Hostel Info */}
        <div className="p-6">
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-6">
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{hostel.name}</h1>
              
              {/* Location */}
              <div className="flex items-center text-gray-600 mb-4">
                <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>{hostel.location?.address}, {hostel.location?.city}, {hostel.location?.state}</span>
              </div>

              {/* School */}
              {hostel.associated_school && (
                <div className="flex items-center text-gray-600 mb-4">
                  <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  </svg>
                  <span>{hostel.associated_school}</span>
                </div>
              )}

              {/* Description */}
              <p className="text-gray-700 mb-6 leading-relaxed">{hostel.description}</p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 lg:w-64">
              {inSelection ? (
                <button
                  onClick={handleRemoveFromSelection}
                  className="w-full px-6 py-3 border-2 border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition duration-200 font-medium"
                >
                  Remove from Selection
                </button>
              ) : (
                <button
                  onClick={handleAddToSelection}
                  disabled={addingToSelection}
                  className="w-full px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {addingToSelection ? 'Adding...' : 'Add to My Selection'}
                </button>
              )}
              
              <button
                onClick={async () => {
                  try {
                    console.log('Book Now button clicked');
                    if (!inSelection) {
                      console.log('Adding to selection first...');
                      await handleAddToSelection();
                    }
                    console.log('Navigating to selection...');
                    navigate('/student-dashboard/selection');
                  } catch (error) {
                    console.error('Error in Book Now:', error);
                    showToast('Error processing booking. Please try again.', 'error');
                  }
                }}
                className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition duration-200 font-medium"
              >
                Book Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Hostel Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pricing */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">💰 Pricing</h3>
              <div className={`grid ${hostel.use_semester_pricing ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'} gap-4`}>
                {hostel.use_semester_pricing && (
                  <div className="bg-blue-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600 mb-1">Semester Rate</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {currencySymbol}{hostel.price_per_room?.semester?.toLocaleString() || 'N/A'}
                    </p>
                  </div>
                )}
                <div className="bg-green-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 mb-1">Yearly Rate</p>
                  <p className="text-2xl font-bold text-green-600">
                    {currencySymbol}{hostel.price_per_room?.yearly?.toLocaleString() || 'N/A'}
                  </p>
                </div>
              </div>
          </div>

          {/* Amenities */}
          {hostel.amenities && hostel.amenities.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">🏠 Amenities</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hostel.amenities.map((amenity, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="text-blue-600 font-bold text-sm">
                        {amenity.icon || '🏠'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{amenity.name}</p>
                      {amenity.description && (
                        <p className="text-sm text-gray-600">{amenity.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Available Rooms */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900">🏠 Available Rooms ({availableRooms.length})</h3>
              <button
                onClick={() => navigate(`/student-dashboard/hostel/${id}/3d`)}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 font-medium transition-all flex items-center gap-2 shadow-md hover:shadow-xl"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                View 3D Layout
              </button>
            </div>
            {availableRooms.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {availableRooms.map((room) => (
                  <div 
                    key={room._id} 
                    onClick={() => handleOpenBookingModal(room)}
                    className="border border-gray-200 rounded-lg p-4 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer group"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-bold text-gray-900 text-lg group-hover:text-blue-600 transition-colors">Room {room.room_number}</h4>
                        <p className="text-sm text-gray-500">Floor {room.floor}</p>
                      </div>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoomTypeColor(room.type)}`}>
                        {room.type.charAt(0).toUpperCase() + room.type.slice(1)}
                      </span>
                    </div>
                    
                    <div className="space-y-2 text-sm text-gray-600 mb-4">
                      <div className="flex justify-between">
                        <span>Capacity:</span>
                        <span className="font-medium text-gray-900">{room.capacity} persons</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Available:</span>
                        <span className="font-medium text-green-600">{room.available_slots} bed {room.available_slots === 1 ? 'space' : 'spaces'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Price:</span>
                        <span className="font-bold text-blue-600 text-base">
                          {currencySymbol}{hostel.use_semester_pricing 
                            ? `${room.price?.semester?.toLocaleString() || 0}/semester`
                            : `${room.price?.yearly?.toLocaleString() || 0}/year`}
                        </span>
                      </div>
                    </div>

                    {room.amenities && room.amenities.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-medium text-gray-700 mb-1">Room Amenities:</p>
                        <div className="flex flex-wrap gap-1">
                          {room.amenities.slice(0, 3).map((amenity, idx) => (
                            <span key={idx} className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                              {amenity.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <button className="w-full px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all font-medium text-sm">
                        Book This Room
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <svg className="mx-auto h-12 w-12 text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                <p>No rooms available at the moment</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Contact & Info */}
        <div className="space-y-6">
          {/* Contact Information */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">📞 Contact Information</h3>
            <div className="space-y-3">
              {hostel.contact_info?.phone && (
                <div className="flex items-center gap-3">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <span className="text-gray-700">{hostel.contact_info.phone}</span>
                </div>
              )}
              {hostel.contact_info?.email && (
                <div className="flex items-center gap-3">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="text-gray-700">{hostel.contact_info.email}</span>
                </div>
              )}
            </div>
          </div>

          {/* Payment Information */}
          {hasPaymentInfo && (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">💳 Payment Details</h3>
              <div className="space-y-3 text-gray-700">
                {paymentInfo.bank_name && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Bank:</span>
                    <span className="font-medium text-gray-900">{paymentInfo.bank_name}</span>
                  </div>
                )}
                {paymentInfo.account_name && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Name:</span>
                    <span className="font-medium text-gray-900">{paymentInfo.account_name}</span>
                  </div>
                )}
                {paymentInfo.account_number && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Account Number:</span>
                    <span className="font-medium text-gray-900">{paymentInfo.account_number}</span>
                  </div>
                )}
                {paymentInfo.mobile_money && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Mobile Money:</span>
                    <span className="font-medium text-gray-900">{paymentInfo.mobile_money}</span>
                  </div>
                )}
                {paymentInfo.instructions && (
                  <div className="pt-3 border-t border-gray-100">
                    <p className="text-sm text-gray-600">Instructions:</p>
                    <p className="text-sm text-gray-700 mt-1 whitespace-pre-line">{paymentInfo.instructions}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Hostel Stats */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">📊 Hostel Information</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Total Rooms:</span>
                <span className="font-medium text-gray-900">{hostel.totalRooms}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Available Rooms:</span>
                <span className="font-medium text-green-600">{availableRooms.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Manager:</span>
                <span className="font-medium text-gray-900">{hostel.manager_id?.name || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">⚡ Quick Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/student-dashboard/selection')}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition duration-200 font-medium"
              >
                View My Selection
              </button>
              <button
                onClick={() => navigate('/student-dashboard')}
                className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition duration-200 font-medium"
              >
                Browse More Hostels
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      {bookingModal && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-green-600 to-blue-600 px-6 py-4 flex justify-between items-center rounded-t-xl flex-shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white">Book Room {bookingModal.room.room_number}</h3>
                <p className="text-green-100 text-sm">{bookingModal.hostel.name}</p>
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
                      <p className="text-gray-600">{bookingModal.hostel?.use_semester_pricing ? 'Semester Rate' : 'Yearly Rate'}</p>
                      <p className="font-bold text-blue-600">
                        {currencySymbol}{bookingModal.hostel?.use_semester_pricing 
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
                        {bookingModal.hostel?.use_semester_pricing ? 'Duration (Semesters)' : 'Duration (Years)'} <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="duration_semesters"
                        value={bookingForm.duration_semesters}
                        onChange={handleBookingFormChange}
                        required
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        {bookingModal.hostel?.use_semester_pricing ? (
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
                  {bookingForm.duration_semesters && bookingModal.hostel && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h4 className="font-semibold text-gray-900 mb-2">Pricing Summary</h4>
                      <div className="space-y-1 text-sm">
                        {bookingModal.hostel.use_semester_pricing ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Semester Rate:</span>
                              <span className="font-medium">{currencySymbol}{bookingModal.room.price?.semester?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Duration:</span>
                              <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Semester' : 'Semesters'}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-green-300">
                              <span className="font-semibold text-gray-900">Total Amount:</span>
                              <span className="font-bold text-green-600 text-lg">
                                {currencySymbol}{(bookingModal.room.price?.semester * bookingForm.duration_semesters).toLocaleString()}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Yearly Rate:</span>
                              <span className="font-medium">{currencySymbol}{bookingModal.room.price?.yearly?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Duration:</span>
                              <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Year' : 'Years'}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-green-300">
                              <span className="font-semibold text-gray-900">Total Amount:</span>
                              <span className="font-bold text-green-600 text-lg">
                                {currencySymbol}{(bookingModal.room.price?.yearly * bookingForm.duration_semesters).toLocaleString()}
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

export default HostelDetails;
