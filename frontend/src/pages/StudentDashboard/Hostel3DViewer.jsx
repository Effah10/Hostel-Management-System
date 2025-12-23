import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import RoomTile from '../../components/shared/RoomTile';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';

const Hostel3DViewer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [structure, setStructure] = useState(null);
  const [hostel, setHostel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedBlock, setSelectedBlock] = useState(0);
  const [selectedFloor, setSelectedFloor] = useState(0);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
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
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (id) {
    fetchStructure();
      fetchHostel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchHostel = async () => {
    try {
      const response = await api.get(`/hostels/${id}`);
      if (response.data.success) {
        setHostel(response.data.data);
      }
    } catch (err) {
      console.error('Error fetching hostel:', err);
    }
  };

  const fetchStructure = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/hostels/${id}/structure`);
      if (response.data.success) {
        setStructure(response.data.data);
      }
    } catch (err) {
      console.error('Error fetching structure:', err);
      setError(err.response?.data?.message || 'Failed to load hostel structure');
    } finally {
      setLoading(false);
    }
  };

  const handleRoomClick = async (room) => {
    if (!hostel) {
      showToast('Hostel information is unavailable.', 'error');
      return;
    }

    setSelectedRoom(room);
    setShowBookingModal(true);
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
    await fetchRoomOccupants(id, room._id);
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
    if ((name === 'check_in' || name === 'duration_semesters') && hostel) {
      const checkInDate = name === 'check_in' ? new Date(value) : new Date(bookingForm.check_in);
      const duration = name === 'duration_semesters' ? parseInt(value) : parseInt(bookingForm.duration_semesters);
      
      if (checkInDate && !isNaN(checkInDate.getTime()) && duration) {
        const checkOut = new Date(checkInDate);
        const useSemester = hostel.use_semester_pricing;
        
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
        hostel_id: id,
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
    setShowBookingModal(false);
      
      // Refresh structure to update room availability
      fetchStructure();
      
      // Redirect to bookings page
      navigate('/student-dashboard/bookings');
    } catch (error) {
      console.error('Error creating booking:', error);
      showToast(error.response?.data?.message || 'Failed to create booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
  };

  const closeToast = () => {
    setToast(null);
  };

  const currency = hostel?.price_per_room?.currency || 'GHS';
  const currencySymbol = currency === 'GHS' ? '₵' : '$';

  // Helper function to get room type from capacity (matching backend logic)
  const getRoomType = (capacity) => {
    if (capacity === 1) return 'single';
    if (capacity === 2) return 'double';
    if (capacity === 3) return 'triple';
    if (capacity === 4) return 'quad';
    if (capacity > 4) return 'dormitory';
    return 'double'; // default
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
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <svg className="mx-auto h-12 w-12 text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <h3 className="text-lg font-semibold text-red-900 mb-2">Error Loading Hostel</h3>
        <p className="text-red-700">{error}</p>
        <button
          onClick={() => navigate('/student-dashboard')}
          className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  if (!structure || !structure.blocks || structure.blocks.length === 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
        <svg className="mx-auto h-20 w-20 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">No Rooms Available</h3>
        <p className="text-gray-600">This hostel doesn't have any rooms configured yet.</p>
      </div>
    );
  }

  const currentBlock = structure.blocks[selectedBlock];
  const currentFloor = currentBlock?.floors[selectedFloor];
  const currentRooms = currentFloor?.rooms || [];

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
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl shadow-lg p-6 text-white">
        <h2 className="text-3xl font-bold mb-2">{structure.name}</h2>
        <p className="text-blue-100">Select a room to book</p>
      </div>

      {/* Legend */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Room Status Legend</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-green-300 border-2 border-green-500 rounded-lg"></div>
            <span className="text-gray-700">Available</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-300 border-2 border-blue-500 rounded-lg"></div>
            <span className="text-gray-700">Partially Booked</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-red-300 border-2 border-red-500 rounded-lg"></div>
            <span className="text-gray-700">Fully Booked</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-yellow-300 border-2 border-yellow-500 rounded-lg"></div>
            <span className="text-gray-700">Maintenance</span>
          </div>
        </div>
      </div>

      {/* Block Selector */}
      {structure.blocks.length > 1 && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Select Block</h3>
          <div className="flex flex-wrap gap-2">
            {structure.blocks.map((block, i) => (
              <button
                key={block.name}
                onClick={() => {
                  setSelectedBlock(i);
                  setSelectedFloor(0);
                }}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  selectedBlock === i
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Block {block.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Floor Navigation */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">Floor {currentFloor?.number || 'N/A'}</h3>
          <span className="text-xs text-gray-500">
            {currentRooms.length} rooms on this floor
          </span>
        </div>
        <div className="flex flex-wrap gap-2 overflow-x-auto">
          {currentBlock?.floors.map((floor, i) => (
            <button
              key={floor.number}
              onClick={() => setSelectedFloor(i)}
              className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
                selectedFloor === i
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {floor.number === 0 ? 'Ground' : `Floor ${floor.number}`}
            </button>
          ))}
        </div>
      </div>

      {/* Room Grid */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
        {currentRooms.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600">No rooms on this floor</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-10 gap-3">
            {currentRooms.map((room) => (
              <RoomTile
                key={room._id}
                room={room}
                onClick={() => handleRoomClick(room)}
                showDetails={true}
              />
            ))}
          </div>
        )}
      </div>

      {/* Booking Modal */}
      {showBookingModal && selectedRoom && hostel && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-green-600 to-blue-600 px-6 py-4 flex justify-between items-center rounded-t-xl flex-shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white">Book Room {selectedRoom.room_number}</h3>
                <p className="text-green-100 text-sm">{hostel.name}</p>
              </div>
              <button
                onClick={() => setShowBookingModal(false)}
                className="text-white hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content - Scrollable */}
            <div className="overflow-y-auto flex-1">
              {selectedRoom.status !== 'available' && selectedRoom.status !== 'partially_booked' ? (
                <div className="p-6">
                  <div className="bg-gray-50 rounded-lg p-6 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                    <p className="text-gray-700 font-medium text-lg mb-2">Room is not available for booking</p>
                    <p className="text-gray-600 text-sm mb-4">
                      This room is currently {selectedRoom.status === 'booked' ? 'fully booked' : selectedRoom.status === 'maintenance' ? 'under maintenance' : 'unavailable'}.
                    </p>
                    <button
                      onClick={() => setShowBookingModal(false)}
                      className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
              <form onSubmit={handleSubmitBooking} className="p-6">
                {/* Room Details Summary */}
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Room Type</p>
                      <p className="font-semibold text-gray-900 capitalize">
                        {selectedRoom.type || getRoomType(selectedRoom.capacity)}
                      </p>
                    </div>
                <div>
                      <p className="text-gray-600">Capacity</p>
                      <p className="font-semibold text-gray-900">{selectedRoom.capacity} persons</p>
                </div>
                <div>
                      <p className="text-gray-600">Available Bed Space</p>
                      <p className="font-semibold text-green-600">{selectedRoom.available_slots} bed {selectedRoom.available_slots === 1 ? 'space' : 'spaces'}</p>
                </div>
                <div>
                      <p className="text-gray-600">{hostel?.use_semester_pricing ? 'Semester Rate' : 'Yearly Rate'}</p>
                      <p className="font-bold text-blue-600">
                        {currencySymbol}{hostel?.use_semester_pricing 
                          ? selectedRoom.price?.semester?.toLocaleString()
                          : selectedRoom.price?.yearly?.toLocaleString()}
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

                  {roomOccupants.length === 0 && !loadingOccupants && selectedRoom && (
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
                        {hostel?.use_semester_pricing ? 'Duration (Semesters)' : 'Duration (Years)'} <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="duration_semesters"
                        value={bookingForm.duration_semesters}
                        onChange={handleBookingFormChange}
                        required
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        {hostel?.use_semester_pricing ? (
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
                  {bookingForm.duration_semesters && hostel && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h4 className="font-semibold text-gray-900 mb-2">Pricing Summary</h4>
                      <div className="space-y-1 text-sm">
                        {hostel.use_semester_pricing ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Semester Rate:</span>
                              <span className="font-medium">{currencySymbol}{selectedRoom.price?.semester?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Duration:</span>
                              <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Semester' : 'Semesters'}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-green-300">
                              <span className="font-semibold text-gray-900">Total Amount:</span>
                              <span className="font-bold text-green-600 text-lg">
                                {currencySymbol}{(selectedRoom.price?.semester * bookingForm.duration_semesters).toLocaleString()}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Yearly Rate:</span>
                              <span className="font-medium">{currencySymbol}{selectedRoom.price?.yearly?.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Duration:</span>
                              <span className="font-medium">{bookingForm.duration_semesters} {bookingForm.duration_semesters === 1 ? 'Year' : 'Years'}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-green-300">
                              <span className="font-semibold text-gray-900">Total Amount:</span>
                              <span className="font-bold text-green-600 text-lg">
                                {currencySymbol}{(selectedRoom.price?.yearly * bookingForm.duration_semesters).toLocaleString()}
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
                  onClick={() => setShowBookingModal(false)}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                    type="submit"
                    disabled={submitting || (selectedRoom.status !== 'available' && selectedRoom.status !== 'partially_booked')}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-600 text-white rounded-lg hover:from-green-700 hover:to-blue-700 font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {submitting ? 'Creating Booking...' : 'Confirm Booking'}
                </button>
              </div>
              </form>
            )}
            </div>
          </div>
        </div>
      )}

      {/* CSS Animation */}
      <style jsx>{`
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(30px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default Hostel3DViewer;

