import React, { useState, useEffect } from 'react';
import api, { getBackendUrl } from '../../api/axiosConfig';

const Bookings = ({ user, hostel }) => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // all, pending, approved, rejected
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [bookingToDelete, setBookingToDelete] = useState(null);
  
  // Create booking modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [bookingDates, setBookingDates] = useState({
    check_in: '',
    duration_semesters: 1
  });
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [paymentMethod, setPaymentMethod] = useState('manual');
  const [specialRequests, setSpecialRequests] = useState('');
  const [creating, setCreating] = useState(false);
  const [managerHostels, setManagerHostels] = useState([]);
  const [selectedHostelForBooking, setSelectedHostelForBooking] = useState(hostel);
  const [pendingVerifications, setPendingVerifications] = useState([]);
  const [loadingVerifications, setLoadingVerifications] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState(null);

  useEffect(() => {
    // Always try to fetch bookings, even if no hostel is set
    fetchBookings();
    fetchPendingVerifications();
    if (hostel?._id) {
      fetchRooms();
      setSelectedHostelForBooking(hostel);
    } else {
      // If no hostel prop, try to fetch manager's hostels
      fetchManagerHostels();
    }
  }, [user, hostel]);

  // Listen for profile updates to refresh bookings (so student names update)
  useEffect(() => {
    const handleProfileUpdate = () => {
      fetchBookings(); // Refresh bookings to get updated student names
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('userUpdated', handleProfileUpdate);

    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('userUpdated', handleProfileUpdate);
    };
  }, []);

  const fetchManagerHostels = async () => {
    if (!user?.id) return;
    
    try {
      const response = await api.get(`/hostels?manager_id=${user.id}`);
      if (response.data.success) {
        const hostelsData = response.data.data?.docs || response.data.data || [];
        setManagerHostels(hostelsData);
        if (hostelsData.length > 0 && !selectedHostelForBooking) {
          setSelectedHostelForBooking(hostelsData[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching manager hostels:', err);
    }
  };

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await api.get('/bookings');
      const allBookings = response.data.data?.docs || response.data.data || [];
      
      // Backend already filters bookings by manager's hostel_id, so we don't need to filter again
      // Just use the bookings as returned by the API
      setBookings(allBookings);
    } catch (err) {
      console.error('Error fetching bookings:', err);
      setError('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingVerifications = async () => {
    try {
      setLoadingVerifications(true);
      const response = await api.get('/bookings/pending-verifications');
      if (response.data.success) {
        setPendingVerifications(response.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching pending verifications:', err);
    } finally {
      setLoadingVerifications(false);
    }
  };

  const fetchRooms = async (hostelId) => {
    const targetHostelId = hostelId || selectedHostelForBooking?._id || hostel?._id;
    if (!targetHostelId) return;
    
    try {
      const response = await api.get(`/rooms/hostels/${targetHostelId}/rooms?available_only=true`);
      const roomsData = response.data.data || [];
      setRooms(roomsData);
    } catch (err) {
      console.error('Error fetching rooms:', err);
    }
  };

  const searchStudents = async (searchTerm) => {
    if (searchTerm.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      const response = await api.get(`/bookings/search-students?search=${encodeURIComponent(searchTerm)}`);
      setSearchResults(response.data.data || []);
    } catch (err) {
      console.error('Error searching students:', err);
      setSearchResults([]);
    }
  };

  useEffect(() => {
    if (studentSearch) {
      const timeoutId = setTimeout(() => {
        searchStudents(studentSearch);
      }, 300);
      return () => clearTimeout(timeoutId);
    } else {
      setSearchResults([]);
    }
  }, [studentSearch]);

  // Fetch rooms when modal opens if not already loaded
  useEffect(() => {
    if (showCreateModal) {
      const currentHostel = selectedHostelForBooking || hostel;
      if (currentHostel?._id && rooms.length === 0) {
        fetchRooms(currentHostel._id);
      }
    }
  }, [showCreateModal, selectedHostelForBooking, hostel]);

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    
    if (!selectedStudent || !selectedRoom || !bookingDates.check_in) {
      alert('Please fill in all required fields');
      return;
    }

    // Calculate check-out date (assuming 1 semester = 4 months)
    const checkIn = new Date(bookingDates.check_in);
    const checkOut = new Date(checkIn);
    checkOut.setMonth(checkOut.getMonth() + (bookingDates.duration_semesters * 4));

    const currentHostel = selectedHostelForBooking || hostel;
    if (!currentHostel?._id) {
      alert('Please select a hostel first');
      return;
    }

    try {
      setCreating(true);
      const response = await api.post('/bookings/manager-create', {
        student_id: selectedStudent._id,
        hostel_id: currentHostel._id,
        room_id: selectedRoom._id,
        booking_dates: {
          check_in: checkIn.toISOString(),
          check_out: checkOut.toISOString(),
          duration_semesters: bookingDates.duration_semesters
        },
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        special_requests: specialRequests || undefined
      });

      // Dispatch event to notify other components (like Overview) to refresh
      window.dispatchEvent(new Event('bookingsUpdated'));

      alert('Booking created successfully!');
      setShowCreateModal(false);
      resetCreateForm();
      fetchBookings();
      const currentHostel = selectedHostelForBooking || hostel;
      if (currentHostel?._id) {
        fetchRooms(currentHostel._id); // Refresh rooms to update availability
      }
    } catch (err) {
      console.error('Error creating booking:', err);
      alert(err.response?.data?.message || 'Failed to create booking');
    } finally {
      setCreating(false);
    }
  };

  const resetCreateForm = () => {
    setStudentSearch('');
    setSearchResults([]);
    setSelectedStudent(null);
    setSelectedRoom(null);
    setBookingDates({
      check_in: '',
      duration_semesters: 1
    });
    setPaymentStatus('pending');
    setPaymentMethod('manual');
    setSpecialRequests('');
  };

  // Filter rooms by student gender if student is selected
  const getAvailableRooms = () => {
    if (!selectedStudent || !selectedStudent.gender) {
      return rooms.filter(room => room.is_available && room.available_slots > 0);
    }

    const studentGender = selectedStudent.gender.toLowerCase();
    return rooms.filter(room => {
      if (!room.is_available || room.available_slots <= 0) return false;
      
      // If room is mixed gender, allow any student
      if (room.gender === 'mixed') return true;
      
      // If room is gender-specific, must match student gender
      return room.gender === studentGender;
    });
  };

  const handleApproveBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to approve this booking?')) {
      return;
    }

    try {
      setProcessing(true);
      await api.patch(`/bookings/${bookingId}/approve`);

      // Dispatch event to notify other components (like Overview) to refresh
      window.dispatchEvent(new Event('bookingsUpdated'));

      alert('Booking approved successfully!');
      fetchBookings();
      fetchPendingVerifications();
      setSelectedBooking(null);
      setShowReceiptModal(false);
      setSelectedReceiptBooking(null);
    } catch (err) {
      console.error('Error approving booking:', err);
      alert(err.response?.data?.message || 'Failed to approve booking');
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectBooking = async (bookingId) => {
    const reason = prompt('Please provide a reason for rejection:');
    if (!reason) return;

    try {
      setProcessing(true);
      await api.patch(`/bookings/${bookingId}/reject`, {
        rejection_reason: reason
      });

      // Dispatch event to notify other components (like Overview) to refresh
      window.dispatchEvent(new Event('bookingsUpdated'));

      alert('Booking rejected');
      fetchBookings();
      fetchPendingVerifications();
      setSelectedBooking(null);
      setShowReceiptModal(false);
      setSelectedReceiptBooking(null);
    } catch (err) {
      console.error('Error rejecting booking:', err);
      alert('Failed to reject booking');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteClick = (booking) => {
    setBookingToDelete(booking);
    setShowDeleteModal(true);
  };

  const handleDeleteBooking = async () => {
    if (!bookingToDelete) return;

    const bookingId = bookingToDelete._id;

    try {
      setProcessing(true);
      
      // Delete the booking from database
      await api.delete(`/bookings/${bookingId}`);

      // Close modal first
      setShowDeleteModal(false);
      setBookingToDelete(null);

      // Immediately remove from local state for instant UI update
      setBookings(prev => prev.filter(booking => booking._id !== bookingId));
      
      // Close the selected booking if it's the one being deleted
      if (selectedBooking?._id === bookingId) {
        setSelectedBooking(null);
      }

      // Dispatch event to notify other components (like Overview) to refresh
      window.dispatchEvent(new Event('bookingsUpdated'));

      // Also refresh from server to ensure consistency
      await fetchBookings();
    } catch (err) {
      console.error('Error deleting booking:', err);
      // Refresh on error to ensure UI is in sync
      await fetchBookings();
      alert(err.response?.data?.message || 'Failed to delete booking');
    } finally {
      setProcessing(false);
    }
  };

  const filteredBookings = bookings.filter(booking => {
    if (filter === 'all') return true;
    if (filter === 'awaiting_confirmation') return booking.status === 'awaiting_confirmation';
    return booking.status === filter;
  });

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      awaiting_confirmation: 'bg-orange-100 text-orange-800 border-orange-200',
      approved: 'bg-green-100 text-green-800 border-green-200',
      rejected: 'bg-red-100 text-red-800 border-red-200',
      cancelled: 'bg-gray-100 text-gray-800 border-gray-200',
      completed: 'bg-blue-100 text-blue-800 border-blue-200',
      expired: 'bg-gray-100 text-gray-800 border-gray-200'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getPaymentStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800',
      paid: 'bg-green-100 text-green-800',
      partial: 'bg-orange-100 text-orange-800',
      failed: 'bg-red-100 text-red-800',
      refunded: 'bg-blue-100 text-blue-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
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
            <button onClick={fetchBookings} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
              Try again
            </button>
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
          <h2 className="text-2xl font-bold text-gray-900">📋 Booking Management</h2>
          <p className="text-gray-600 mt-1">Manage student bookings and reservations</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={async (e) => {
              e.preventDefault();
              e.stopPropagation();
              
              // Check if we have a hostel (from prop or fetched)
              let currentHostel = selectedHostelForBooking || hostel;
              
              if (!currentHostel?._id) {
                // Try to fetch hostels if we don't have one
                if (managerHostels.length === 0) {
                  try {
                    await fetchManagerHostels();
                    // Re-fetch to get updated state, or use a callback
                    const response = await api.get(`/hostels?manager_id=${user.id}`);
                    if (response.data.success) {
                      const hostelsData = response.data.data?.docs || response.data.data || [];
                      if (hostelsData.length === 0) {
                        alert('Please add a hostel first before creating bookings.');
                        return;
                      }
                      setManagerHostels(hostelsData);
                      setSelectedHostelForBooking(hostelsData[0]);
                      currentHostel = hostelsData[0];
                    }
                  } catch (err) {
                    console.error('Error fetching hostels:', err);
                    alert('Please add a hostel first before creating bookings.');
                    return;
                  }
                } else if (managerHostels.length > 0) {
                  setSelectedHostelForBooking(managerHostels[0]);
                  currentHostel = managerHostels[0];
                } else {
                  alert('Please add a hostel first before creating bookings.');
                  return;
                }
              }
              
              // Ensure we have rooms loaded for the selected hostel
              if (currentHostel?._id && rooms.length === 0) {
                await fetchRooms(currentHostel._id);
              }
              
              setShowCreateModal(true);
            }}
            type="button"
            className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 cursor-pointer active:bg-green-800"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Booking
          </button>
          <button
            onClick={fetchBookings}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-yellow-500">
          <div className="text-2xl font-bold text-yellow-600">
            {bookings.filter(b => b.status === 'pending').length}
          </div>
          <div className="text-sm text-gray-600">Pending</div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-green-500">
          <div className="text-2xl font-bold text-green-600">
            {bookings.filter(b => b.status === 'approved').length}
          </div>
          <div className="text-sm text-gray-600">Approved</div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-red-500">
          <div className="text-2xl font-bold text-red-600">
            {bookings.filter(b => b.status === 'rejected').length}
          </div>
          <div className="text-sm text-gray-600">Rejected</div>
        </div>
        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-blue-500">
          <div className="text-2xl font-bold text-blue-600">{bookings.length}</div>
          <div className="text-sm text-gray-600">Total</div>
        </div>
      </div>

      {/* Pending Payment Verifications Section */}
      <div className="bg-gradient-to-br from-orange-50 to-red-50 border-2 border-orange-300 rounded-xl shadow-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <svg className="h-6 w-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Pending Payment Verifications
            {pendingVerifications.length > 0 && (
              <span className="bg-orange-600 text-white text-sm px-3 py-1 rounded-full">
                {pendingVerifications.length}
              </span>
            )}
          </h3>
          <button
            onClick={fetchPendingVerifications}
            className="text-sm text-orange-600 hover:text-orange-700 font-medium flex items-center gap-1"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>

        {loadingVerifications ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mx-auto"></div>
            <p className="text-sm text-gray-600 mt-2">Loading verifications...</p>
          </div>
        ) : pendingVerifications.length === 0 ? (
          <div className="text-center py-8 bg-white rounded-lg border border-orange-200">
            <svg className="h-12 w-12 text-gray-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-gray-600 font-medium">No pending verifications</p>
            <p className="text-sm text-gray-500 mt-1">Bookings with uploaded receipts will appear here</p>
          </div>
        ) : (

          <div className="space-y-4">
            {pendingVerifications.map((booking) => {
              const timeLeft = booking.expiresAt 
                ? Math.max(0, Math.floor((new Date(booking.expiresAt) - new Date()) / (1000 * 60 * 60)))
                : null;

              return (
                <div key={booking._id} className="bg-white rounded-lg border-2 border-orange-200 p-5 shadow-md">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h4 className="text-lg font-semibold text-gray-900">
                          {booking.student_id?.name || 'Unknown Student'}
                        </h4>
                        <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded">
                          {booking.status === 'awaiting_confirmation' ? 'Receipt Uploaded' : 'Pending Payment'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-1">{booking.student_id?.email}</p>
                      <p className="text-sm text-gray-600">
                        Room: <span className="font-medium">{booking.room_id?.room_number}</span> | 
                        Reference: <span className="font-medium">{booking.reference_code}</span>
                      </p>
                    </div>
                    {timeLeft !== null && (
                      <div className="text-right">
                        <p className="text-xs text-gray-500">Time Left</p>
                        <p className={`text-sm font-semibold ${timeLeft < 12 ? 'text-red-600' : 'text-orange-600'}`}>
                          {timeLeft}h
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 text-sm">
                    <div>
                      <span className="text-gray-500">Amount:</span>
                      <p className="font-semibold text-green-600">
                        GHS {booking.pricing?.total_amount?.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500">Check-in:</span>
                      <p className="font-medium">
                        {new Date(booking.booking_dates?.check_in).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500">Duration:</span>
                      <p className="font-medium">
                        {booking.booking_dates?.duration_semesters} {booking.booking_dates?.duration_semesters === 1 ? 'Year' : 'Years'}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500">Created:</span>
                      <p className="font-medium">
                        {new Date(booking.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {booking.receipt_file?.url && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-3">
                        {booking.receipt_file.url.match(/\.(jpg|jpeg|png|gif)$/i) ? (
                          <div className="relative w-20 h-20 flex-shrink-0">
                            <img
                              src={`${getBackendUrl()}${booking.receipt_file.url}`}
                              alt="Receipt preview"
                              className="w-full h-full object-cover rounded border border-gray-300 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => {
                                setSelectedReceiptBooking(booking);
                                setShowReceiptModal(true);
                              }}
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                          </div>
                        ) : (
                          <div className="w-20 h-20 flex-shrink-0 bg-blue-100 rounded border border-blue-300 flex items-center justify-center">
                            <svg className="h-8 w-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex-1">
                          <button
                            onClick={() => {
                              setSelectedReceiptBooking(booking);
                              setShowReceiptModal(true);
                            }}
                            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-sm font-medium mb-1"
                          >
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            View Full Receipt
                          </button>
                          {booking.receipt_note && (
                            <p className="text-xs text-gray-600 mt-1 line-clamp-2">Note: {booking.receipt_note}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleApproveBooking(booking._id)}
                      disabled={processing}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleRejectBooking(booking._id)}
                      disabled={processing}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <div className="flex gap-2 flex-wrap">
          {['all', 'pending', 'awaiting_confirmation', 'approved', 'rejected', 'cancelled'].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status === 'awaiting_confirmation' ? 'Awaiting Confirmation' : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings List */}
      {filteredBookings.length === 0 ? (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <svg className="mx-auto h-16 w-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">No bookings found</h3>
          <p className="text-gray-600 mt-1">
            {filter === 'all' 
              ? 'No students have booked rooms in your hostel yet. Bookings will appear here once students make reservations.' 
              : `No ${filter} bookings to display.`}
          </p>
          {filter === 'all' && (
            <div className="mt-4 text-sm text-gray-500">
              <p>💡 <strong>Tip:</strong> Make sure your hostel is published and visible to students.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredBookings.map((booking) => (
            <div
              key={booking._id}
              className="bg-white rounded-lg shadow-md border border-gray-200 p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {booking.student_id?.name || 'Unknown Student'}
                    </h3>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(booking.status)}`}>
                      {booking.status === 'awaiting_confirmation' ? 'Awaiting Confirmation' : booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace(/_/g, ' ')}
                    </span>
                    {booking.receipt_file?.url && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
                        📄 Receipt Uploaded
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{booking.student_id?.email}</p>
                </div>
                <button
                  onClick={() => setSelectedBooking(selectedBooking?._id === booking._id ? null : booking)}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  {selectedBooking?._id === booking._id ? 'Hide Details' : 'View Details'}
                </button>
              </div>

              {/* Quick Info */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mb-4">
                <div>
                  <span className="text-gray-500">Room:</span>
                  <p className="font-medium">{booking.room_id?.room_number || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Check-in:</span>
                  <p className="font-medium">{new Date(booking.booking_dates?.check_in).toLocaleDateString()}</p>
                </div>
                <div>
                  <span className="text-gray-500">Duration:</span>
                  <p className="font-medium">{booking.booking_dates?.duration_months} months</p>
                </div>
                <div>
                  <span className="text-gray-500">Amount:</span>
                  <p className="font-bold text-blue-600">GHS {booking.pricing?.total_amount?.toLocaleString()}</p>
                </div>
              </div>

              {/* Payment Status */}
              <div className="flex items-center gap-2 mb-4">
                <span className="text-sm text-gray-600">Payment:</span>
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(booking.payment_status)}`}>
                  {booking.payment_status.charAt(0).toUpperCase() + booking.payment_status.slice(1)}
                </span>
              </div>

              {/* Expanded Details */}
              {selectedBooking?._id === booking._id && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-2">Booking Details</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Booking ID:</span>
                          <span className="font-mono">{booking._id.slice(-8)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Created:</span>
                          <span>{new Date(booking.createdAt).toLocaleDateString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Check-out:</span>
                          <span>{new Date(booking.booking_dates?.check_out).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-gray-900 mb-2">Student Contact</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Phone:</span>
                          <span>{booking.student_id?.contact?.phone || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Email:</span>
                          <span>{booking.student_id?.email}</span>
                        </div>
                      </div>
                      
                      {booking.special_requests && (
                        <div className="mt-3">
                          <h4 className="font-semibold text-gray-900 mb-1">Special Requests:</h4>
                          <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">{booking.special_requests}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Receipt Display */}
                  {booking.receipt_file?.url && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-3">
                        {booking.receipt_file.url.match(/\.(jpg|jpeg|png|gif)$/i) ? (
                          <div className="relative w-20 h-20 flex-shrink-0">
                            <img
                              src={`${getBackendUrl()}${booking.receipt_file.url}`}
                              alt="Receipt preview"
                              className="w-full h-full object-cover rounded border border-gray-300 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => {
                                setSelectedReceiptBooking(booking);
                                setShowReceiptModal(true);
                              }}
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                          </div>
                        ) : (
                          <div className="w-20 h-20 flex-shrink-0 bg-blue-100 rounded border border-blue-300 flex items-center justify-center">
                            <svg className="h-8 w-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex-1">
                          <button
                            onClick={() => {
                              setSelectedReceiptBooking(booking);
                              setShowReceiptModal(true);
                            }}
                            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-sm font-medium mb-1"
                          >
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            View Full Receipt
                          </button>
                          {booking.receipt_note && (
                            <p className="text-xs text-gray-600 mt-1 line-clamp-2">Note: {booking.receipt_note}</p>
                          )}
                          {booking.reference_code && (
                            <p className="text-xs text-gray-500 mt-1">Reference: <span className="font-mono">{booking.reference_code}</span></p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions for Pending and Awaiting Confirmation Bookings */}
                  {(booking.status === 'pending' || booking.status === 'awaiting_confirmation') && (
                    <div className="flex gap-3 mt-4">
                      <button
                        onClick={() => handleApproveBooking(booking._id)}
                        disabled={processing}
                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Approve & Book Room
                      </button>
                      <button
                        onClick={() => handleRejectBooking(booking._id)}
                        disabled={processing}
                        className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Reject Booking
                      </button>
                    </div>
                  )}

                  {/* Delete/Cancel Button for All Bookings - Always Visible */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => handleDeleteClick(booking)}
                      disabled={processing}
                      className={`w-full px-4 py-2 text-white rounded-lg hover:opacity-90 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2 ${
                        booking.status === 'cancelled' 
                          ? 'bg-gray-600 hover:bg-gray-700' 
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      {booking.status === 'cancelled' ? 'Delete Booking' : 'Delete/Cancel Booking'}
                    </button>
                  </div>

                  {booking.rejection_reason && (
                    <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3">
                      <p className="text-sm font-semibold text-red-800">Rejection Reason:</p>
                      <p className="text-sm text-red-600">{booking.rejection_reason}</p>
                    </div>
                  )}

                  {booking.cancellation_reason && (
                    <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <p className="text-sm font-semibold text-gray-800">Cancellation Reason:</p>
                      <p className="text-sm text-gray-600">{booking.cancellation_reason}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Booking Modal */}
      {showCreateModal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCreateModal(false);
              resetCreateForm();
            }
          }}
        >
          <div 
            className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-gray-900">Create New Booking</h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetCreateForm();
                  }}
                  className="text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Hostel Selection if multiple hostels */}
              {(managerHostels.length > 1 || (!hostel && managerHostels.length > 0)) && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Hostel <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedHostelForBooking?._id || ''}
                    onChange={(e) => {
                      const selected = managerHostels.find(h => h._id === e.target.value);
                      setSelectedHostelForBooking(selected);
                      if (selected) {
                        fetchRooms(selected._id);
                      }
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select a hostel</option>
                    {managerHostels.map((h) => (
                      <option key={h._id} value={h._id}>{h.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <form onSubmit={handleCreateBooking} className="space-y-4">
                {/* Student Search */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Student <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search by name or email..."
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    {searchResults.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {searchResults.map((student) => (
                          <button
                            key={student._id}
                            type="button"
                            onClick={() => {
                              setSelectedStudent(student);
                              setStudentSearch(`${student.name} (${student.email})`);
                              setSearchResults([]);
                            }}
                            className="w-full px-4 py-2 text-left hover:bg-blue-50 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium">{student.name}</div>
                              <div className="text-sm text-gray-500">{student.email}</div>
                            </div>
                            {student.gender && (
                              <span className="text-xs px-2 py-1 bg-gray-100 rounded">
                                {student.gender}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {selectedStudent && (
                    <div className="mt-2 p-2 bg-blue-50 rounded-lg">
                      <div className="text-sm">
                        <span className="font-medium">Selected:</span> {selectedStudent.name} ({selectedStudent.email})
                        {selectedStudent.gender && (
                          <span className="ml-2 text-xs px-2 py-1 bg-blue-200 rounded">
                            {selectedStudent.gender}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Room Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Room <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedRoom?._id || ''}
                    onChange={(e) => {
                      const room = getAvailableRooms().find(r => r._id === e.target.value);
                      setSelectedRoom(room);
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select a room</option>
                    {getAvailableRooms().map((room) => (
                      <option key={room._id} value={room._id}>
                        {room.room_number} - {room.type} ({room.available_slots} bed spaces available)
                        {room.gender && room.gender !== 'mixed' && ` - ${room.gender} only`}
                      </option>
                    ))}
                  </select>
                  {selectedRoom && (
                    <div className="mt-2 p-2 bg-gray-50 rounded-lg text-sm">
                      <div>Capacity: {selectedRoom.capacity} | Available Bed Space: {selectedRoom.available_slots}</div>
                      <div>Price: GHS {selectedRoom.price?.semester} per semester</div>
                      {selectedRoom.gender && selectedRoom.gender !== 'mixed' && (
                        <div className="text-orange-600 font-medium">
                          ⚠️ This room is for {selectedRoom.gender} students only
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Booking Dates */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Check-in Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={bookingDates.check_in}
                      onChange={(e) => setBookingDates({ ...bookingDates, check_in: e.target.value })}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Duration (Semesters) <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={bookingDates.duration_semesters}
                      onChange={(e) => setBookingDates({ ...bookingDates, duration_semesters: parseInt(e.target.value) })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map(num => (
                        <option key={num} value={num}>{num} {num === 1 ? 'semester' : 'semesters'}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Payment Status */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Payment Status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="partial">Partial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="manual">Manual/Cash</option>
                      <option value="cash">Cash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="cheque">Cheque</option>
                    </select>
                  </div>
                </div>

                {/* Special Requests */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Special Requests
                  </label>
                  <textarea
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Any special requests or notes..."
                  />
                </div>

                {/* Pricing Summary */}
                {selectedRoom && bookingDates.duration_semesters && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-semibold text-gray-900 mb-2">Pricing Summary</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span>Semester Rate:</span>
                        <span>GHS {selectedRoom.price?.semester}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Duration:</span>
                        <span>{bookingDates.duration_semesters} {bookingDates.duration_semesters === 1 ? 'semester' : 'semesters'}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>Total Amount:</span>
                        <span>GHS {(selectedRoom.price?.semester * bookingDates.duration_semesters).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Form Actions */}
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      resetCreateForm();
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !selectedStudent || !selectedRoom}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {creating ? 'Creating...' : 'Create Booking'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && bookingToDelete && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowDeleteModal(false);
              setBookingToDelete(null);
            }
          }}
        >
          <div 
            className="bg-white rounded-xl shadow-2xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0">
                  <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-medium text-gray-900">Delete Booking</h3>
                </div>
              </div>

              {/* Content */}
              <div className="mb-6">
                <p className="text-sm text-gray-700 mb-2">
                  Are you sure you want to delete this booking?
                </p>
                {bookingToDelete.student_id?.name && (
                  <p className="text-sm text-gray-600 mb-4">
                    Booking for <strong>{bookingToDelete.student_id.name}</strong> will be permanently removed.
                  </p>
                )}
                <p className="text-xs text-red-600 font-medium">This action cannot be undone.</p>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setBookingToDelete(null);
                  }}
                  disabled={processing}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={handleDeleteBooking}
                  disabled={processing}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center gap-2"
                >
                  {processing && (
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt View Modal */}
      {showReceiptModal && selectedReceiptBooking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl">
              <div>
                <h3 className="text-xl font-bold">Payment Receipt Verification</h3>
                <p className="text-sm text-blue-100 mt-1">
                  Review the receipt and approve to confirm the booking
                </p>
              </div>
              <button
                onClick={() => {
                  setShowReceiptModal(false);
                  setSelectedReceiptBooking(null);
                }}
                className="text-white hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Student</p>
                    <p className="text-sm font-semibold text-gray-900">{selectedReceiptBooking.student_id?.name}</p>
                    <p className="text-xs text-gray-600 mt-1">{selectedReceiptBooking.student_id?.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Reference Code</p>
                    <p className="text-sm font-mono font-semibold text-blue-600">{selectedReceiptBooking.reference_code}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Room</p>
                    <p className="text-sm font-semibold text-gray-900">{selectedReceiptBooking.room_id?.room_number}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Amount</p>
                    <p className="text-lg font-bold text-green-600">GHS {selectedReceiptBooking.pricing?.total_amount?.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {selectedReceiptBooking.receipt_file?.url && (
                <div className="border-2 border-gray-300 rounded-lg p-4 bg-white shadow-sm mb-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-700">Uploaded Receipt</h4>
                    <span className="text-xs text-gray-500">
                      {selectedReceiptBooking.receipt_file.uploaded_at 
                        ? `Uploaded: ${new Date(selectedReceiptBooking.receipt_file.uploaded_at).toLocaleString()}`
                        : ''}
                    </span>
                  </div>
                  {selectedReceiptBooking.receipt_file.url.match(/\.(jpg|jpeg|png|gif)$/i) ? (
                    <div className="relative">
                      <img
                        src={`${getBackendUrl()}${selectedReceiptBooking.receipt_file.url}`}
                        alt="Payment Receipt"
                        className="max-w-full h-auto rounded border border-gray-200 shadow-sm"
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.nextSibling.style.display = 'block';
                        }}
                      />
                      <div className="hidden text-center py-8 bg-gray-50 rounded border border-gray-200">
                        <svg className="h-16 w-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        <p className="text-gray-600 mb-4">Failed to load image</p>
                        <a
                          href={`${getBackendUrl()}${selectedReceiptBooking.receipt_file.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Open in New Tab
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 bg-gray-50 rounded border border-gray-200">
                      <svg className="h-16 w-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      <p className="text-gray-600 mb-4">PDF Receipt</p>
                      <a
                        href={`${getBackendUrl()}${selectedReceiptBooking.receipt_file.url}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        Open PDF
                      </a>
                    </div>
                  )}
                </div>
              )}

              {selectedReceiptBooking.receipt_note && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 mb-1">Student Note:</p>
                  <p className="text-sm text-gray-600">{selectedReceiptBooking.receipt_note}</p>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowReceiptModal(false);
                    setSelectedReceiptBooking(null);
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Close
                </button>
                <button
                  onClick={async () => {
                    if (window.confirm('Are you sure you want to approve this booking? The room will be assigned to the student.')) {
                      await handleApproveBooking(selectedReceiptBooking._id);
                      setShowReceiptModal(false);
                      setSelectedReceiptBooking(null);
                    }
                  }}
                  disabled={processing}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  {processing ? 'Approving...' : '✓ Approve & Book Room'}
                </button>
                <button
                  onClick={() => handleRejectBooking(selectedReceiptBooking._id)}
                  disabled={processing}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  Reject Booking
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Bookings;

