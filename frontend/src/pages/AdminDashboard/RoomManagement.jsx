import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';

const RoomManagement = () => {
  const [rooms, setRooms] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [selectedHostelId, setSelectedHostelId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchHostels();
  }, []);

  useEffect(() => {
    if (hostels.length > 0) {
      fetchRooms();
    }
  }, [selectedHostelId, hostels]);

  const fetchHostels = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Only fetch approved hostels
      const response = await api.get('/hostels?approval_status=approved');
      const hostelsData = response.data.data?.docs || response.data.data || response.data || [];
      // Filter to only active, approved hostels
      const approvedHostels = hostelsData.filter(h => h.approval_status === 'approved' && h.is_active !== false);
      setHostels(approvedHostels);
    } catch (error) {
      console.error('Error fetching hostels:', error);
      setError('Failed to load hostels');
      showToast('Failed to load hostels', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      setLoading(true);
      setError(null);
      
      let response;
      if (selectedHostelId === 'all') {
        // Fetch all rooms with higher limit to get all rooms from approved hostels
        // Backend now filters to only approved hostels automatically
        response = await api.get('/rooms?limit=1000');
      } else {
        // Fetch rooms for specific hostel
        response = await api.get(`/rooms/hostels/${selectedHostelId}/rooms`);
      }

      let roomsData = response.data.data?.docs || response.data.data || response.data || [];
      
      // Additional filter on frontend to ensure only approved hostels
      if (selectedHostelId === 'all' && hostels.length > 0) {
        const approvedHostelIds = hostels.map(h => h._id?.toString() || h._id);
        roomsData = roomsData.filter(room => {
          const roomHostelId = room.hostel_id?._id?.toString() || room.hostel_id?.toString() || room.hostel_id;
          // Also check if hostel is populated and has approval_status
          if (room.hostel_id && typeof room.hostel_id === 'object') {
            // If hostel is populated, check its approval_status
            if (room.hostel_id.approval_status !== 'approved' || room.hostel_id.is_active === false) {
              return false;
            }
          }
          return roomHostelId && approvedHostelIds.includes(roomHostelId);
        });
      }
      
      setRooms(roomsData);
    } catch (error) {
      console.error('Error fetching rooms:', error);
      setError('Failed to load rooms');
      showToast('Failed to load rooms', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getHostelName = (hostelId) => {
    if (!hostelId) return 'N/A';
    
    // If hostel_id is populated (object with name property), use it directly
    if (typeof hostelId === 'object' && hostelId.name) {
      return hostelId.name;
    }
    
    // Otherwise, find in hostels array
    const idToMatch = typeof hostelId === 'object' ? (hostelId._id || hostelId) : hostelId;
    const hostel = hostels.find(h => {
      const hId = h._id?.toString() || h._id;
      const rId = idToMatch?.toString() || idToMatch;
      return hId === rId;
    });
    return hostel ? hostel.name : 'N/A';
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

  const getStatusColor = (status) => {
    const colors = {
      available: 'bg-green-100 text-green-800',
      booked: 'bg-blue-100 text-blue-800',
      reserved: 'bg-yellow-100 text-yellow-800',
      maintenance: 'bg-orange-100 text-orange-800',
      unavailable: 'bg-red-100 text-red-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getMaintenanceStatusColor = (status) => {
    const colors = {
      good: 'bg-green-100 text-green-800',
      needs_repair: 'bg-yellow-100 text-yellow-800',
      under_maintenance: 'bg-orange-100 text-orange-800',
      out_of_order: 'bg-red-100 text-red-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const filteredRooms = selectedHostelId === 'all' 
    ? rooms 
    : rooms.filter(room => {
        const roomHostelId = room.hostel_id?._id || room.hostel_id;
        return roomHostelId === selectedHostelId;
      });

  const selectedHostel = hostels.find(h => h._id === selectedHostelId);
  const roomCount = filteredRooms.length;
  const availableCount = filteredRooms.filter(r => r.status === 'available' || r.is_available).length;
  const occupiedCount = filteredRooms.filter(r => r.status === 'booked' || r.occupants?.length > 0).length;

  if (loading && hostels.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Hostel Selector */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
            <h2 className="text-2xl font-bold text-gray-900">Room Management</h2>
            <p className="text-gray-600 mt-1">
              {selectedHostelId === 'all' 
                ? 'View and manage rooms across all hostels' 
                : `Viewing rooms for ${selectedHostel?.name || 'selected hostel'}`}
            </p>
          </div>
          
          {/* Hostel Selector */}
          <div className="flex items-center gap-4">
            <div className="flex-1 md:flex-none">
              <label htmlFor="hostel-select" className="block text-sm font-medium text-gray-700 mb-2">
                Select Hostel
              </label>
              <select
                id="hostel-select"
                value={selectedHostelId}
                onChange={(e) => setSelectedHostelId(e.target.value)}
                className="block w-full md:w-64 px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm"
              >
                <option value="all">All Hostels</option>
                {hostels.map((hostel) => (
                  <option key={hostel._id} value={hostel._id}>
                    {hostel.name} - {hostel.location?.city || 'N/A'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        {selectedHostelId !== 'all' && selectedHostel && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-600">Total Rooms</p>
                  <p className="text-2xl font-bold text-blue-900 mt-1">{roomCount}</p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600">Available</p>
                  <p className="text-2xl font-bold text-green-900 mt-1">{availableCount}</p>
                </div>
                <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-orange-600">Occupied</p>
                  <p className="text-2xl font-bold text-orange-900 mt-1">{occupiedCount}</p>
                </div>
                <div className="h-12 w-12 bg-orange-100 rounded-full flex items-center justify-center">
                  <svg className="h-6 w-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
                </div>
              </div>
            </div>
          </div>
        )}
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
                onClick={fetchRooms}
                className="mt-2 text-sm text-red-600 hover:text-red-500 underline"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rooms List */}
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            {selectedHostelId === 'all' 
              ? `All Rooms (${filteredRooms.length})` 
              : `Rooms in ${selectedHostel?.name || 'Selected Hostel'} (${filteredRooms.length})`}
          </h3>
        </div>
        
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <LoadingSpinner />
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="text-center py-12">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
              </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No rooms found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {selectedHostelId === 'all' 
                ? 'No rooms have been added to any hostel yet.' 
                : 'This hostel does not have any rooms yet.'}
            </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Room
                  </th>
                  {selectedHostelId === 'all' && (
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Hostel
                    </th>
                  )}
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Capacity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Occupancy
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Maintenance
                  </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                {filteredRooms.map((room) => {
                  const occupancy = room.occupants?.length || 0;
                  const capacity = room.capacity || 1;
                  const occupancyPercent = (occupancy / capacity) * 100;
                  
                  return (
                    <tr key={room._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{room.room_number}</div>
                        {room.floor && (
                        <div className="text-sm text-gray-500">Floor {room.floor}</div>
                        )}
                      </td>
                      {selectedHostelId === 'all' && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {room.hostel_id?.name || getHostelName(room.hostel_id)}
                          </div>
                      </td>
                      )}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoomTypeColor(room.type)}`}>
                          {room.type ? room.type.charAt(0).toUpperCase() + room.type.slice(1) : 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {capacity}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{occupancy}/{capacity}</div>
                        <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                          <div 
                            className={`h-2 rounded-full ${
                              occupancyPercent >= 100 ? 'bg-red-600' : 
                              occupancyPercent >= 75 ? 'bg-orange-600' : 
                              'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(occupancyPercent, 100)}%` }}
                          ></div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {room.price?.semester ? (
                          <div>
                            <div className="font-medium">GHS {room.price.semester.toLocaleString()}/sem</div>
                            {room.price.yearly && (
                              <div className="text-xs text-gray-500">GHS {room.price.yearly.toLocaleString()}/yr</div>
                            )}
                          </div>
                        ) : room.price?.yearly ? (
                          <div className="font-medium">GHS {room.price.yearly.toLocaleString()}/yr</div>
                        ) : (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          room.status === 'available' || room.is_available 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {room.status === 'available' || room.is_available ? 'Available' : 
                           room.status === 'booked' ? 'Booked' :
                           room.status === 'reserved' ? 'Reserved' : 'Occupied'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {room.maintenance_status ? (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getMaintenanceStatusColor(room.maintenance_status)}`}>
                            {room.maintenance_status.replace('_', ' ')}
                        </span>
                        ) : (
                          <span className="text-gray-400 text-xs">Good</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default RoomManagement;
