import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const HostelExplorer = () => {
  const [hostels, setHostels] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selections, setSelections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedHostel, setSelectedHostel] = useState(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [priceRange, setPriceRange] = useState([0, 50000]);
  const [maxPrice, setMaxPrice] = useState(50000);

  useEffect(() => {
    fetchData();
  }, []);

  // Listen for room updates from manager dashboard
  useEffect(() => {
    const handleRoomsUpdated = () => {
      fetchData();
    };

    window.addEventListener('roomsUpdated', handleRoomsUpdated);
    return () => {
      window.removeEventListener('roomsUpdated', handleRoomsUpdated);
    };
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [hostelsResponse, roomsResponse, selectionsResponse] = await Promise.allSettled([
        api.get('/hostels'),
        api.get('/rooms'),
        api.get('/selections')
      ]);

      const hostelsData = hostelsResponse.status === 'fulfilled'
        ? hostelsResponse.value.data.data?.docs || hostelsResponse.value.data.data || []
        : [];

      const roomsData = roomsResponse.status === 'fulfilled'
        ? roomsResponse.value.data.data?.docs || roomsResponse.value.data.data || []
        : [];

      const selectionsData = selectionsResponse.status === 'fulfilled'
        ? selectionsResponse.value.data.data || []
        : [];

      setHostels(hostelsData);
      setRooms(roomsData);
      setSelections(selectionsData);

      // Calculate max price for slider - need to check each room's hostel for pricing model
      // For now, use the maximum of both semester and yearly prices
      if (roomsData.length > 0) {
        const allPrices = roomsData.flatMap(room => [
          room.price?.semester || 0,
          room.price?.yearly || 0
        ]);
        const maxRoomPrice = Math.max(...allPrices);
        setMaxPrice(maxRoomPrice);
        setPriceRange([0, maxRoomPrice]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  const getHostelRooms = (hostelId) => {
    return rooms.filter(room => 
      room.hostel_id === hostelId || room.hostel_id?._id === hostelId
    );
  };

  const getAvailableRooms = (hostelId) => {
    const hostelRooms = getHostelRooms(hostelId);
    return hostelRooms.filter(room => room.is_available && room.available_slots > 0);
  };

  const getMinPrice = (hostelId) => {
    const availableRooms = getAvailableRooms(hostelId);
    if (availableRooms.length === 0) return 0;
    const hostel = hostels.find(h => h._id === hostelId);
    if (hostel?.use_semester_pricing) {
      return Math.min(...availableRooms.map(room => room.price?.semester || 0));
    } else {
      return Math.min(...availableRooms.map(room => room.price?.yearly || 0));
    }
  };

  const getMaxPrice = (hostelId) => {
    const availableRooms = getAvailableRooms(hostelId);
    if (availableRooms.length === 0) return 0;
    const hostel = hostels.find(h => h._id === hostelId);
    if (hostel?.use_semester_pricing) {
      return Math.max(...availableRooms.map(room => room.price?.semester || 0));
    } else {
      return Math.max(...availableRooms.map(room => room.price?.yearly || 0));
    }
  };

  const isInSelection = (hostelId) => {
    return selections.some(sel => 
      sel.hostel_id?._id === hostelId || sel.hostel_id === hostelId
    );
  };

  const handleAddToSelection = async (hostelId) => {
    try {
      await api.post('/selections', { hostel_id: hostelId });
      fetchData(); // Refresh data
      alert('Hostel added to your selection!');
    } catch (error) {
      console.error('Error adding to selection:', error);
      alert(error.response?.data?.message || 'Failed to add to selection');
    }
  };

  const handleRemoveFromSelection = async (hostelId) => {
    try {
      await api.delete(`/selections/hostel/${hostelId}`);
      fetchData(); // Refresh data
      alert('Hostel removed from your selection');
    } catch (error) {
      console.error('Error removing from selection:', error);
      alert('Failed to remove from selection');
    }
  };

  // Extract unique schools and locations
  const schools = ['all', ...new Set(hostels.map(h => h.location?.state).filter(Boolean))];
  const locations = ['all', ...new Set(hostels.map(h => h.location?.city).filter(Boolean))];

  // Filter hostels
  const filteredHostels = hostels.filter(hostel => {
    const availableRooms = getAvailableRooms(hostel._id);
    if (availableRooms.length === 0) return false;

    const minHostelPrice = getMinPrice(hostel._id);
    const maxHostelPrice = getMaxPrice(hostel._id);

    // Search filter
    if (searchQuery && !hostel.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // School filter (using state as school)
    if (selectedSchool !== 'all' && hostel.location?.state !== selectedSchool) {
      return false;
    }

    // Location filter
    if (selectedLocation !== 'all' && hostel.location?.city !== selectedLocation) {
      return false;
    }

    // Price range filter
    if (maxHostelPrice < priceRange[0] || minHostelPrice > priceRange[1]) {
      return false;
    }

    return true;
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
            <button onClick={fetchData} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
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
          <h2 className="text-2xl font-bold text-gray-900">🏠 Hostel Explorer</h2>
          <p className="text-gray-600 mt-1">Discover and explore available hostels</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Total Hostels</p>
          <p className="text-2xl font-bold text-blue-600">{filteredHostels.length}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">🔍 Filters</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div className="col-span-full">
            <label className="block text-sm font-medium text-gray-700 mb-2">Search Hostel</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Search by hostel name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* School Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">School / State</label>
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {schools.map(school => (
                <option key={school} value={school}>
                  {school === 'all' ? 'All Schools' : school}
                </option>
              ))}
            </select>
          </div>

          {/* Location Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Location / Area</label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {locations.map(location => (
                <option key={location} value={location}>
                  {location === 'all' ? 'All Locations' : location}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div className="col-span-full lg:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Price Range: GHS {priceRange[0].toLocaleString()} - GHS {priceRange[1].toLocaleString()}
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min="0"
                max={maxPrice}
                value={priceRange[0]}
                onChange={(e) => setPriceRange([parseInt(e.target.value), priceRange[1]])}
                className="flex-1"
              />
              <input
                type="range"
                min="0"
                max={maxPrice}
                value={priceRange[1]}
                onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value)])}
                className="flex-1"
              />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>GHS 0</span>
              <span>GHS {maxPrice.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Reset Filters */}
        <div className="mt-4 flex justify-end">
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedSchool('all');
              setSelectedLocation('all');
              setPriceRange([0, maxPrice]);
            }}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Hostels Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredHostels.length === 0 ? (
          <div className="col-span-full text-center py-12 bg-white rounded-xl shadow-lg">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900">No hostels found</h3>
            <p className="mt-2 text-sm text-gray-500">Try adjusting your filters to see more results.</p>
          </div>
        ) : (
          filteredHostels.map((hostel) => {
            const availableRooms = getAvailableRooms(hostel._id);
            const minPrice = getMinPrice(hostel._id);
            const maxPrice = getMaxPrice(hostel._id);
            const inSelection = isInSelection(hostel._id);
            const primaryImageUrl = getPrimaryImageUrl(hostel.images);

            return (
              <div
                key={hostel._id}
                className="group bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]"
              >
                {/* Hostel Image */}
                <div className="h-48 bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center relative overflow-hidden">
                  {primaryImageUrl ? (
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
                  ) : null}
                  <div className="image-fallback w-full h-full flex items-center justify-center absolute inset-0" style={{ display: primaryImageUrl ? 'none' : 'flex' }}>
                    <svg className="h-16 w-16 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  {inSelection && (
                    <div className="absolute top-3 right-3 bg-green-500 text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Selected
                    </div>
                  )}
                </div>

                <div className="p-6">
                  {/* Hostel Header */}
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-bold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                      {hostel.name}
                    </h3>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 whitespace-nowrap ml-2">
                      {availableRooms.length} Available
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {hostel.description}
                  </p>

                  {/* Location & Contact */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-500">
                      <svg className="h-4 w-4 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span className="line-clamp-1">{hostel.location?.city}, {hostel.location?.state}</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-500">
                      <svg className="h-4 w-4 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      {hostel.contact_info?.phone}
                    </div>
                  </div>

                  {/* Room Types */}
                  <div className="mb-4">
                    <h4 className="text-xs font-medium text-gray-700 mb-2">Room Types:</h4>
                    <div className="flex flex-wrap gap-1">
                      {Array.from(new Set(availableRooms.map(room => room.type))).slice(0, 3).map((type) => (
                        <span key={type} className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getRoomTypeColor(type)}`}>
                          {type.charAt(0).toUpperCase() + type.slice(1)}
                        </span>
                      ))}
                      {Array.from(new Set(availableRooms.map(room => room.type))).length > 3 && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          +{Array.from(new Set(availableRooms.map(room => room.type))).length - 3}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price Range */}
                  <div className="mb-4 bg-blue-50 rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Price Range:</span>
                      <span className="font-bold text-blue-600">
                        {hostel.use_semester_pricing ? (
                          <>GHS {minPrice.toLocaleString()} - GHS {maxPrice.toLocaleString()}/semester</>
                        ) : (
                          <>GHS {minPrice.toLocaleString()} - GHS {maxPrice.toLocaleString()}/year</>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Amenities */}
                  {hostel.amenities && hostel.amenities.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-xs font-medium text-gray-700 mb-2">Amenities:</h4>
                      <div className="flex flex-wrap gap-1">
                        {hostel.amenities.slice(0, 2).map((amenity, index) => (
                          <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                            {amenity.name}
                          </span>
                        ))}
                        {hostel.amenities.length > 2 && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            +{hostel.amenities.length - 2} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedHostel(hostel)}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2 px-4 rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200 font-medium text-sm"
                    >
                      View Rooms
                    </button>
                    {inSelection ? (
                      <button
                        onClick={() => handleRemoveFromSelection(hostel._id)}
                        className="px-4 py-2 border-2 border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition duration-200 font-medium text-sm"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAddToSelection(hostel._id)}
                        className="px-4 py-2 border-2 border-green-300 text-green-700 rounded-lg hover:bg-green-50 transition duration-200 font-medium text-sm"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Room Details Modal */}
      {selectedHostel && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {selectedHostel.name}
                </h3>
                <p className="text-blue-100 text-sm">{selectedHostel.location?.city}, {selectedHostel.location?.state}</p>
              </div>
              <button
                onClick={() => setSelectedHostel(null)}
                className="text-white hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {getAvailableRooms(selectedHostel._id).map((room) => (
                  <div key={room._id} className="border-2 border-gray-200 rounded-xl p-4 hover:border-blue-400 hover:shadow-lg transition-all">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-bold text-gray-900 text-lg">Room {room.room_number}</h4>
                        <p className="text-xs text-gray-500">Floor {room.floor}</p>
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
                        {selectedHostel?.use_semester_pricing ? (
                          <div className="text-right">
                            <span className="font-bold text-blue-600 text-base block">
                              GHS {room.price?.semester?.toLocaleString()}/semester
                            </span>
                            {room.price?.yearly && (
                              <span className="font-semibold text-green-600 text-xs block mt-0.5">
                                GHS {room.price.yearly.toLocaleString()}/year
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="font-bold text-blue-600 text-base">
                            GHS {room.price?.yearly?.toLocaleString()}/year
                          </span>
                        )}
                      </div>
                    </div>

                    {room.amenities && room.amenities.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs font-medium text-gray-700 mb-1">Room Amenities:</p>
                        <div className="flex flex-wrap gap-1">
                          {room.amenities.slice(0, 2).map((amenity, idx) => (
                            <span key={idx} className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                              {amenity.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <button 
                      onClick={() => {
                        // Here you would implement booking logic
                        alert(`Booking Room ${room.room_number} - This will be connected to booking flow`);
                      }}
                      className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white py-2 px-3 rounded-lg hover:from-green-600 hover:to-green-700 transition duration-200 font-medium text-sm"
                    >
                      Select Room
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

export default HostelExplorer;

