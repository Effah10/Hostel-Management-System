import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import RoommatesModal from '../../components/RoommatesModal';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';

const CountdownTimer = ({ expiryDate }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const expiry = new Date(expiryDate).getTime();
      const difference = expiry - now;

      if (difference <= 0) {
        setIsExpired(true);
        setTimeLeft('Expired');
        return;
      }

      const hours = Math.floor(difference / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      setIsExpired(false);
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [expiryDate]);

  return (
    <div className={`flex items-center gap-2 ${isExpired ? 'text-red-600' : 'text-yellow-600'}`}>
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span className="font-mono font-semibold">{timeLeft}</span>
    </div>
  );
};

const MyBookings = () => {
  const navigate = useNavigate();
  const [activeBooking, setActiveBooking] = useState(null);
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [canceling, setCanceling] = useState(false);
  const [showRoommatesModal, setShowRoommatesModal] = useState(false);
  const [selectedBookingForRoommates, setSelectedBookingForRoommates] = useState(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [showReceiptUpload, setShowReceiptUpload] = useState(false);
  const [selectedBookingForReceipt, setSelectedBookingForReceipt] = useState(null);
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptNote, setReceiptNote] = useState('');

  useEffect(() => {
    fetchBookings();
    const interval = setInterval(fetchBookings, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, []);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError(null);

      const [activeResponse, allResponse] = await Promise.allSettled([
        api.get('/bookings/my-booking'),
        api.get('/bookings')
      ]);

      if (activeResponse.status === 'fulfilled') {
        setActiveBooking(activeResponse.value.data.data);
      }

      if (allResponse.status === 'fulfilled') {
        const bookingsData = allResponse.value.data.data?.docs || allResponse.value.data.data || [];
        setAllBookings(bookingsData);
      }
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setError('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) {
      return;
    }

    try {
      setCanceling(true);
      await api.put(`/bookings/${bookingId}/cancel`, {
        cancellation_reason: 'Cancelled by student'
      });

      showToast('Booking cancelled successfully', 'success');
      fetchBookings();
    } catch (error) {
      console.error('Error cancelling booking:', error);
      showToast(error.response?.data?.message || 'Failed to cancel booking', 'error');
    } finally {
      setCanceling(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      approved: 'bg-green-100 text-green-800 border-green-200',
      rejected: 'bg-red-100 text-red-800 border-red-200',
      cancelled: 'bg-gray-100 text-gray-800 border-gray-200',
      completed: 'bg-blue-100 text-blue-800 border-blue-200'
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

  const handleDownloadReceipt = async (bookingId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/v1/bookings/${bookingId}/receipt`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to download receipt');
      }

      // Get the filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'Booking_Receipt.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/i);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      // Convert response to blob
      const blob = await response.blob();
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      showToast('Receipt downloaded successfully!', 'success');
    } catch (error) {
      console.error('Error downloading receipt:', error);
      showToast('Failed to download receipt. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadReceipt = async () => {
    if (!receiptFile) {
      showToast('Please select a receipt file', 'error');
      return;
    }

    try {
      setUploadingProof(true);
      
      const formData = new FormData();
      formData.append('receipt', receiptFile);
      formData.append('bookingId', selectedBookingForReceipt._id);
      if (receiptNote) {
        formData.append('note', receiptNote);
      }

      // Don't set Content-Type header - let browser set it with boundary for FormData
      await api.post('/bookings/upload-receipt', formData);
      
      showToast('Receipt uploaded successfully! Awaiting manager confirmation.', 'success');
      setShowReceiptUpload(false);
      setSelectedBookingForReceipt(null);
      setReceiptFile(null);
      setReceiptNote('');
      fetchBookings();
    } catch (error) {
      console.error('Error uploading receipt:', error);
      showToast(error.response?.data?.message || 'Failed to upload receipt', 'error');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleOpenReceiptUpload = (booking) => {
    setSelectedBookingForReceipt(booking);
    setShowReceiptUpload(true);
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
          <h2 className="text-2xl font-bold text-gray-900">My Bookings</h2>
          <p className="text-gray-600 mt-1">Manage your hostel reservations and bookings</p>
        </div>
      </div>

      {/* Active Booking Card */}
      {activeBooking ? (
        <div className={`bg-white rounded-xl shadow-lg border-2 overflow-hidden ${getStatusColor(activeBooking.status)}`}>
          {/* Header Banner */}
          <div className={`px-6 py-4 ${activeBooking.status === 'pending' ? 'bg-yellow-50' : 'bg-green-50'}`}>
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-gray-900">🏠 Current Booking</h3>
                <p className="text-sm text-gray-600">Status: <span className="font-semibold">{activeBooking.status.toUpperCase()}</span></p>
              </div>
              {(activeBooking.status === 'pending' || activeBooking.status === 'awaiting_confirmation') && activeBooking.expiresAt && (
                <div className="bg-white rounded-lg px-4 py-2 shadow-sm border border-yellow-200">
                  <p className="text-xs text-gray-600 mb-1">Payment Deadline:</p>
                  <CountdownTimer expiryDate={activeBooking.expiresAt} />
                </div>
              )}
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {/* Hostel Info */}
            <div className="mb-6">
              <h4 className="text-xl font-bold text-gray-900 mb-2">
                {activeBooking.hostel_id?.name || 'Hostel'}
              </h4>
              <div className="flex items-center text-gray-600 text-sm mb-1">
                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {activeBooking.hostel_id?.location?.address}, {activeBooking.hostel_id?.location?.city}
              </div>
              <div className="flex items-center text-gray-600 text-sm">
                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                </svg>
                Room {activeBooking.room_id?.room_number} - {activeBooking.room_id?.type?.charAt(0).toUpperCase() + activeBooking.room_id?.type?.slice(1)} Room
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">Check-in</p>
                <p className="font-semibold text-gray-900">
                  {new Date(activeBooking.booking_dates?.check_in).toLocaleDateString()}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">Check-out</p>
                <p className="font-semibold text-gray-900">
                  {new Date(activeBooking.booking_dates?.check_out).toLocaleDateString()}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">Duration</p>
                <p className="font-semibold text-gray-900">
                  {activeBooking.booking_dates?.duration_months} {activeBooking.booking_dates?.duration_months === 1 ? 'Month' : 'Months'}
                </p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 mb-1">Total Amount</p>
                <p className="font-bold text-blue-600 text-lg">
                  GHS {activeBooking.pricing?.total_amount?.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Payment Status */}
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <div>
                <p className="text-sm font-medium text-gray-700 mb-1">Payment Status</p>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getPaymentStatusColor(activeBooking.payment_status)}`}>
                  {activeBooking.payment_status.charAt(0).toUpperCase() + activeBooking.payment_status.slice(1)}
                </span>
              </div>
            </div>

            {/* Special Requests */}
            {activeBooking.special_requests && (
              <div className="mb-6">
                <p className="text-sm font-medium text-gray-700 mb-2">Special Requests:</p>
                <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{activeBooking.special_requests}</p>
              </div>
            )}

            {/* Payment Instructions for Pending Bookings */}
            {(activeBooking.status === 'pending' || activeBooking.status === 'awaiting_confirmation') && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Payment Instructions
                  </h4>
                  {activeBooking.expiresAt && (
                    <div className="bg-white rounded-lg px-4 py-2 border border-blue-300">
                      <p className="text-xs text-gray-600 mb-1">Time Remaining:</p>
                      <CountdownTimer expiryDate={activeBooking.expiresAt} />
                    </div>
                  )}
                </div>

                {/* Reference Code */}
                {activeBooking.reference_code && (
                  <div className="bg-white rounded-lg p-4 mb-4 border border-blue-200">
                    <p className="text-sm font-medium text-gray-700 mb-2">Payment Reference Code:</p>
                    <div className="flex items-center gap-2">
                      <code className="text-2xl font-bold text-blue-600 bg-blue-50 px-4 py-2 rounded border-2 border-blue-300">
                        {activeBooking.reference_code}
                      </code>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(activeBooking.reference_code);
                          showToast('Reference code copied!', 'success');
                        }}
                        className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-gray-600 mt-2">Include this code in your payment transaction</p>
                  </div>
                )}

                {/* Bank Details */}
                {activeBooking.hostel_id?.payment_info && (
                  <div className="bg-white rounded-lg p-4 mb-4 border border-blue-200">
                    <p className="text-sm font-semibold text-gray-900 mb-3">Bank Transfer Details:</p>
                    <div className="space-y-2 text-sm">
                      {activeBooking.hostel_id.payment_info.bank_name && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Bank Name:</span>
                          <span className="font-medium text-gray-900">{activeBooking.hostel_id.payment_info.bank_name}</span>
                        </div>
                      )}
                      {activeBooking.hostel_id.payment_info.account_name && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Account Name:</span>
                          <span className="font-medium text-gray-900">{activeBooking.hostel_id.payment_info.account_name}</span>
                        </div>
                      )}
                      {activeBooking.hostel_id.payment_info.account_number && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Account Number:</span>
                          <span className="font-medium text-gray-900">{activeBooking.hostel_id.payment_info.account_number}</span>
                        </div>
                      )}
                      {activeBooking.hostel_id.payment_info.mobile_money && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Mobile Money:</span>
                          <span className="font-medium text-gray-900">{activeBooking.hostel_id.payment_info.mobile_money}</span>
                        </div>
                      )}
                      {activeBooking.hostel_id.payment_info.instructions && (
                        <div className="mt-3 pt-3 border-t border-gray-200">
                          <p className="text-xs text-gray-600">{activeBooking.hostel_id.payment_info.instructions}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Amount */}
                <div className="bg-white rounded-lg p-4 mb-4 border border-blue-200">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">Amount to Pay:</span>
                    <span className="text-2xl font-bold text-green-600">
                      GHS {activeBooking.pricing?.total_amount?.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Upload Receipt Button */}
                {activeBooking.status === 'pending' && (
                  <button
                    onClick={() => handleOpenReceiptUpload(activeBooking)}
                    className="w-full px-6 py-3 bg-gradient-to-r from-green-600 to-blue-600 text-white rounded-lg hover:from-green-700 hover:to-blue-700 font-semibold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload Payment Receipt
                  </button>
                )}

                {/* Awaiting Confirmation Message */}
                {activeBooking.status === 'awaiting_confirmation' && (
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                    <div className="flex items-start">
                      <svg className="h-5 w-5 text-orange-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div className="text-sm text-orange-800">
                        <p className="font-semibold mb-1">Receipt Uploaded</p>
                        <p>Your payment receipt has been uploaded and is awaiting manager verification. You will be notified once your booking is confirmed.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Manager Profile - Show for approved bookings */}
            {activeBooking.status === 'approved' && activeBooking.hostel_id?.manager && (
              <div className="bg-white border-2 border-blue-200 rounded-lg p-6 mb-6 shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Your Hostel Manager
                  </h4>
                </div>
                <div className="flex items-start gap-4 mb-4">
                  <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg">
                    {activeBooking.hostel_id.manager.profile_image ? (
                      <img 
                        src={activeBooking.hostel_id.manager.profile_image} 
                        alt={activeBooking.hostel_id.manager.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-bold text-white">
                        {activeBooking.hostel_id.manager.name?.charAt(0).toUpperCase() || 'M'}
                      </span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h5 className="text-lg font-semibold text-gray-900 mb-1">
                      {activeBooking.hostel_id.manager.name || 'Hostel Manager'}
                    </h5>
                    {activeBooking.hostel_id.manager.email && (
                      <p className="text-sm text-gray-600 mb-1 flex items-center gap-2">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        {activeBooking.hostel_id.manager.email}
                      </p>
                    )}
                    {activeBooking.hostel_id.manager.contact && (
                      <p className="text-sm text-gray-600 flex items-center gap-2">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        {activeBooking.hostel_id.manager.contact}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => {
                    // Navigate to Messages page with manager ID in state
                    navigate('/student-dashboard/messages', { 
                      state: { 
                        openConversationWith: activeBooking.hostel_id.manager._id,
                        managerName: activeBooking.hostel_id.manager.name
                      } 
                    });
                  }}
                  className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-semibold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  Message Manager
                </button>
                <p className="text-xs text-gray-500 mt-3 text-center">
                  Report issues, share concerns, or ask questions directly to your hostel manager
                </p>
              </div>
            )}

            {/* Download Receipt Section - Show for approved bookings */}
            {activeBooking.status === 'approved' && (
              <div className="bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-200 rounded-xl p-6 mb-6 shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-green-500 to-blue-500 flex items-center justify-center shadow-lg">
                      <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-900">Official Booking Receipt</h4>
                      <p className="text-sm text-gray-600">Download your official booking receipt PDF</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDownloadReceipt(activeBooking._id)}
                    disabled={loading}
                    className="px-6 py-3 bg-gradient-to-r from-green-600 to-blue-600 text-white rounded-lg hover:from-green-700 hover:to-blue-700 font-semibold transition-all flex items-center gap-2 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {loading ? 'Downloading...' : 'Download Receipt PDF'}
                  </button>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <p className="text-sm text-gray-700">
                    <strong>Important:</strong> Please keep this receipt safe. You'll need to present it during check-in for verification. 
                    The receipt contains all your booking details, payment information, and manager approval.
                  </p>
                </div>
              </div>
            )}

            {/* Hostel Portal Access - Show only for approved bookings */}
            {activeBooking.status === 'approved' && activeBooking.payment_status === 'confirmed' && (
              <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-6 mb-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <h4 className="text-lg font-bold text-gray-900">Booking Confirmed!</h4>
                    </div>
                    <p className="text-sm text-gray-700">
                      Your booking is confirmed. Access your hostel portal to report issues, view announcements, and connect with your roommates.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => {
                        setSelectedBookingForRoommates(activeBooking);
                        setShowRoommatesModal(true);
                      }}
                      className="px-6 py-3 bg-white border-2 border-blue-500 text-blue-600 rounded-lg hover:bg-blue-50 font-semibold transition-all duration-200 transform hover:scale-105 flex items-center justify-center gap-2 shadow-md hover:shadow-xl"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                      Know Your Roommates
                    </button>
                    <button
                      onClick={() => navigate(`/student-dashboard/hostel/${activeBooking.hostel_id?._id}`)}
                      className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-semibold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                      Access Hostel Portal
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3">
              {(activeBooking.status === 'pending' || activeBooking.status === 'awaiting_confirmation') && (
                <button
                  onClick={() => handleCancelBooking(activeBooking._id)}
                  disabled={canceling}
                  className="px-6 py-3 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 font-medium transition-colors disabled:opacity-50"
                >
                  {canceling ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              )}
              {activeBooking.status === 'approved' && (
                <button className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium transition-colors flex items-center justify-center gap-2">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Booking Confirmed
                </button>
              )}
            </div>

            {/* Booking Details */}
            <div className="mt-6 pt-6 border-t border-gray-200 text-xs text-gray-500">
              <div className="flex justify-between">
                <span>Booking ID: {activeBooking._id}</span>
                <span>Created: {new Date(activeBooking.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* No Active Booking */
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <svg className="mx-auto h-20 w-20 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Active Booking</h3>
          <p className="text-gray-600 mb-6">You don't have any active bookings at the moment.</p>
          <button
            onClick={() => navigate('/student-dashboard')}
            className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 font-medium transition-all gap-2"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            Browse Available Hostels
          </button>
        </div>
      )}

      {/* Booking History */}
      {allBookings.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
            <h3 className="text-lg font-bold text-gray-900">Booking History</h3>
            <p className="text-sm text-gray-600">View all your past and current bookings</p>
          </div>

          <div className="p-6">
            <div className="space-y-4">
              {allBookings.map((booking) => (
                <div key={booking._id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-semibold text-gray-900">
                        {booking.hostel_id?.name || 'Hostel'} - Room {booking.room_id?.room_number}
                      </h4>
                      <p className="text-xs text-gray-500">
                        {booking.reference_code ? `Ref: ${booking.reference_code}` : `ID: ${booking._id.slice(-8)}`}
                      </p>
                    </div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                      {booking.status === 'awaiting_confirmation' ? 'Awaiting Confirmation' : booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-gray-500">Check-in</p>
                      <p className="font-medium">{new Date(booking.booking_dates?.check_in).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Duration</p>
                      <p className="font-medium">{booking.booking_dates?.duration_months}mo</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Amount</p>
                      <p className="font-medium">GHS {booking.pricing?.total_amount?.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Created</p>
                      <p className="font-medium">{new Date(booking.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Receipt Upload Modal */}
      {showReceiptUpload && selectedBookingForReceipt && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900">Upload Payment Receipt</h3>
              <button
                onClick={() => {
                  setShowReceiptUpload(false);
                  setSelectedBookingForReceipt(null);
                  setReceiptFile(null);
                  setReceiptNote('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>Reference Code:</strong> {selectedBookingForReceipt.reference_code}
                </p>
                <p className="text-sm text-blue-800 mt-1">
                  <strong>Amount:</strong> GHS {selectedBookingForReceipt.pricing?.total_amount?.toLocaleString()}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Receipt File <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        // Validate file size (5MB)
                        if (file.size > 5 * 1024 * 1024) {
                          showToast('File size must be less than 5MB', 'error');
                          e.target.value = '';
                          return;
                        }
                        // Validate file type
                        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
                        if (!validTypes.includes(file.type)) {
                          showToast('Only JPG, PNG, and PDF files are allowed', 'error');
                          e.target.value = '';
                          return;
                        }
                        setReceiptFile(file);
                      }
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>
                {receiptFile && (
                  <p className="text-xs text-green-600 mt-1">
                    Selected: {receiptFile.name} ({(receiptFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-1">Accepted formats: JPG, PNG, PDF (Max 5MB)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Note (Optional)
                </label>
                <textarea
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  placeholder="Add any additional information about your payment..."
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setShowReceiptUpload(false);
                    setSelectedBookingForReceipt(null);
                    setReceiptFile(null);
                    setReceiptNote('');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUploadReceipt}
                  disabled={!receiptFile || uploadingProof}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploadingProof ? 'Uploading...' : 'Upload Receipt'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Roommates Modal */}
      {showRoommatesModal && selectedBookingForRoommates && (
        <RoommatesModal
          hostelId={selectedBookingForRoommates.hostel_id?._id}
          roomId={selectedBookingForRoommates.room_id?._id}
          onClose={() => {
            setShowRoommatesModal(false);
            setSelectedBookingForRoommates(null);
          }}
        />
      )}
    </div>
  );
};

export default MyBookings;

