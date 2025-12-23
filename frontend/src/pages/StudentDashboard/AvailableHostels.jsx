import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const AvailableHostels = ({ user }) => {
  const [hostels, setHostels] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedHostel, setSelectedHostel] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [filterPrice, setFilterPrice] = useState('all');

  useEffect(() => {
    fetchHostels();
  }, []);

  const fetchHostels = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [hostelsResponse, roomsResponse] = await Promise.allSettled([
        api.get('/hostels'),
        api.get('/rooms')
      ]);

      const hostelsData = hostelsResponse.status === 'fulfilled' 
        ? hostelsResponse.value.data.data?.docs || hostelsResponse.value.data.data || hostelsResponse.value.data || []
        : [];

      const roomsData = roomsResponse.status === 'fulfilled' 
        ? roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || roomsResponse.value.data || []
        : [];

      setHostels(hostelsData);
      setRooms(roomsData);
    } catch (error) {
      console.error('Error fetching hostels:', error);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  const getHostelRooms = (hostelId) => {
    return rooms.filter(room => room.hostel_id === hostelId);
  };

  const getAvailableRooms = (hostelId) => {
    const hostelRooms = getHostelRooms(hostelId);
    return hostelRooms.filter(room => room.is_available && (!room.occupants || room.occupants.length < room.capacity));
  };

  const filteredHostels = hostels.filter(hostel => {
    const availableRooms = getAvailableRooms(hostel._id);
    return availableRooms.length > 0;
  });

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
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white rounded-xl shadow-lg p-6 border border-gray-200 animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-2/3"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error Loading Hostels</h3>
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
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Available Hostels</h2>
          <p className="text-gray-600">Browse and explore available hostels and rooms</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200">
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Room Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Types</option>
              <option value="single">Single</option>
              <option value="double">Double</option>
              <option value="triple">Triple</option>
              <option value="quad">Quad</option>
              <option value="dormitory">Dormitory</option>
            </select>
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Price Range:</label>
            <select
              value={filterPrice}
              onChange={(e) => setFilterPrice(e.target.value)}
              className="border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Prices</option>
              <option value="0-5000">₹0 - ₹5,000</option>
              <option value="5000-10000">₹5,000 - ₹10,000</option>
              <option value="10000-15000">₹10,000 - ₹15,000</option>
              <option value="15000+">₹15,000+</option>
            </select>
          </div>
        </div>
      </div>

      {/* Hostels Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredHostels.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No hostels available</h3>
            <p className="mt-1 text-sm text-gray-500">No hostels match your current filters.</p>
          </div>
        ) : (
          filteredHostels.map((hostel) => {
            const availableRooms = getAvailableRooms(hostel._id);
            
            return (
              <div
                key={hostel._id}
                className="group bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300 hover:scale-105 hover:-translate-y-1"
              >
                {/* Hostel Image */}
                <div className="h-48 bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center relative overflow-hidden">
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
                    <svg className="h-16 w-16 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors duration-300">
                      {hostel.name}
                    </h3>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      {availableRooms.length} Available
                    </span>
                  </div>

                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {hostel.description}
                  </p>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-500">
                      <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {hostel.location?.address}, {hostel.location?.city}
                    </div>
                    <div className="flex items-center text-sm text-gray-500">
                      <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      {hostel.contact_info?.phone}
                    </div>
                  </div>

                  {/* Room Types Available */}
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Available Room Types:</h4>
                    <div className="flex flex-wrap gap-1">
                      {Array.from(new Set(availableRooms.map(room => room.type))).slice(0, 3).map((type) => (
                        <span key={type} className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRoomTypeColor(type)}`}>
                          {type.charAt(0).toUpperCase() + type.slice(1)}
                        </span>
                      ))}
                      {Array.from(new Set(availableRooms.map(room => room.type))).length > 3 && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          +{Array.from(new Set(availableRooms.map(room => room.type))).length - 3} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price Range */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Price Range:</span>
                      <span className="font-medium text-gray-900">
                        {hostel.use_semester_pricing ? (
                          <>
                            ₹{Math.min(...availableRooms.map(room => room.price?.semester || 0)).toLocaleString()} - 
                            ₹{Math.max(...availableRooms.map(room => room.price?.semester || 0)).toLocaleString()}/semester
                          </>
                        ) : (
                          <>
                            ₹{Math.min(...availableRooms.map(room => room.price?.yearly || 0)).toLocaleString()} - 
                            ₹{Math.max(...availableRooms.map(room => room.price?.yearly || 0)).toLocaleString()}/year
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Amenities */}
                  {hostel.amenities && hostel.amenities.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Amenities:</h4>
                      <div className="flex flex-wrap gap-1">
                        {hostel.amenities.slice(0, 3).map((amenity, index) => (
                          <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {amenity.name}
                          </span>
                        ))}
                        {hostel.amenities.length > 3 && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            +{hostel.amenities.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => setSelectedHostel(hostel)}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2 px-4 rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200 font-medium"
                  >
                    View Rooms
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Room Details Modal */}
      {selectedHostel && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Available Rooms - {selectedHostel.name}
                </h3>
                <button
                  onClick={() => setSelectedHostel(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {getAvailableRooms(selectedHostel._id).map((room) => (
                  <div key={room._id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-gray-900">Room {room.room_number}</h4>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoomTypeColor(room.type)}`}>
                        {room.type.charAt(0).toUpperCase() + room.type.slice(1)}
                      </span>
                    </div>
                    <div className="space-y-1 text-sm text-gray-600">
                      <div>Floor: {room.floor}</div>
                      <div>Capacity: {room.capacity}</div>
                      <div>Available: {room.capacity - (room.occupants?.length || 0)}</div>
                      <div className="font-medium text-gray-900">
                        {selectedHostel?.use_semester_pricing ? (
                          <div>
                            <div>₹{room.price?.semester?.toLocaleString()}/semester</div>
                            {room.price?.yearly && (
                              <div className="text-xs text-gray-500">₹{room.price.yearly.toLocaleString()}/year</div>
                            )}
                          </div>
                        ) : (
                          <div>₹{room.price?.yearly?.toLocaleString()}/year</div>
                        )}
                      </div>
                    </div>
                    <button className="w-full mt-3 bg-blue-600 text-white py-1 px-3 rounded text-sm hover:bg-blue-700 transition duration-200">
                      Book Room
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AvailableHostels;
