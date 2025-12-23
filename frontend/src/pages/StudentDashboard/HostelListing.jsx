import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import { getPrimaryImageUrl } from '../../utils/imageUtils';

const HostelListing = () => {
  const navigate = useNavigate();
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [priceRange, setPriceRange] = useState([0, 100000]);
  const [maxPrice, setMaxPrice] = useState(100000);

  // Selection states
  const [selections, setSelections] = useState([]);
  const [addingToSelection, setAddingToSelection] = useState(null);

  useEffect(() => {
    // Check for initial school filter from login
    const initialSchoolFilter = sessionStorage.getItem('initialSchoolFilter');
    if (initialSchoolFilter) {
      // Apply the school filter
      setSelectedSchool(initialSchoolFilter);
      // Clear it from sessionStorage so it doesn't persist on refresh
      sessionStorage.removeItem('initialSchoolFilter');
    }
    
    fetchHostels();
    fetchSelections();
  }, []);

  const fetchHostels = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await api.get('/hostels');
      const hostelsData = response.data.data?.docs || response.data.data || [];
      
      setHostels(hostelsData);
      
      // Calculate max price for slider
      if (hostelsData.length > 0) {
        const maxHostelPrice = Math.max(...hostelsData.map(hostel => 
          hostel.use_semester_pricing 
            ? (hostel.price_per_room?.semester || 0)
            : (hostel.price_per_room?.yearly || 0)
        ));
        setMaxPrice(maxHostelPrice);
        setPriceRange([0, maxHostelPrice]);
      }
    } catch (error) {
      console.error('Error fetching hostels:', error);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  const fetchSelections = async () => {
    try {
      const response = await api.get('/selections');
      const selectionsData = response.data.data || [];
      setSelections(selectionsData);
    } catch (error) {
      console.error('Error fetching selections:', error);
    }
  };

  const handleAddToSelection = async (hostelId) => {
    try {
      setAddingToSelection(hostelId);
      await api.post('/selections', { hostel_id: hostelId });
      await fetchSelections();
      showToast('Hostel added to your selection!', 'success');
    } catch (error) {
      console.error('Error adding to selection:', error);
      showToast(error.response?.data?.message || 'Failed to add to selection', 'error');
    } finally {
      setAddingToSelection(null);
    }
  };

  const handleRemoveFromSelection = async (hostelId) => {
    try {
      await api.delete(`/selections/hostel/${hostelId}`);
      await fetchSelections();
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

  const isInSelection = (hostelId) => {
    return selections.some(sel => 
      sel.hostel_id?._id === hostelId || sel.hostel_id === hostelId
    );
  };

  // Extract unique schools and locations
  const schools = ['all', ...new Set(hostels.map(h => h.associated_school).filter(Boolean))];
  const locations = ['all', ...new Set(hostels.map(h => h.location?.city).filter(Boolean))];

  // Filter and sort hostels
  const filteredHostels = hostels
    .filter(hostel => {
      // Search filter
      if (searchQuery && !hostel.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !hostel.location?.city.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }

      // School filter
      if (selectedSchool !== 'all' && hostel.associated_school !== selectedSchool) {
        return false;
      }

      // Location filter
      if (selectedLocation !== 'all' && hostel.location?.city !== selectedLocation) {
        return false;
      }

      // Price range filter
      const price = hostel.use_semester_pricing 
        ? (hostel.price_per_room?.semester || 0)
        : (hostel.price_per_room?.yearly || 0);
      if (price < priceRange[0] || price > priceRange[1]) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      const getPrice = (hostel) => hostel.use_semester_pricing 
        ? (hostel.price_per_room?.semester || 0)
        : (hostel.price_per_room?.yearly || 0);
      
      switch (sortBy) {
        case 'price_low':
          return getPrice(a) - getPrice(b);
        case 'price_high':
          return getPrice(b) - getPrice(a);
        case 'location':
          return (a.location?.city || '').localeCompare(b.location?.city || '');
        case 'name':
        default:
          return (a.name || '').localeCompare(b.name || '');
      }
    });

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
            <button onClick={fetchHostels} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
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
          <h2 className="text-2xl font-bold text-gray-900">🏠 Available Hostels</h2>
          <p className="text-gray-600 mt-1">Discover and explore available hostels near you</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-500">Total Hostels</p>
          <p className="text-2xl font-bold text-blue-600">{filteredHostels.length}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-gradient-to-br from-white to-gray-50 rounded-xl shadow-lg p-4 border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-2 rounded-lg shadow-md">
              <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900">Search & Filter</h3>
          </div>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedSchool('all');
              setSelectedLocation('all');
              setSortBy('name');
              setPriceRange([0, maxPrice]);
            }}
            className="px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 flex items-center gap-1.5"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Reset
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              Search Hostel
            </label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search by name or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm"
              />
            </div>
          </div>

          {/* School Filter */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              <div className="flex items-center gap-1">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                </svg>
                School
              </div>
            </label>
            <div className="relative">
              <select
                value={selectedSchool}
                onChange={(e) => setSelectedSchool(e.target.value)}
                className="w-full px-3 py-2 pl-8 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm appearance-none cursor-pointer"
              >
                {schools.map(school => (
                  <option key={school} value={school}>
                    {school === 'all' ? 'All Schools' : school}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                </svg>
              </div>
              <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          {/* Location Filter */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              <div className="flex items-center gap-1">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Location
              </div>
            </label>
            <div className="relative">
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full px-3 py-2 pl-8 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm appearance-none cursor-pointer"
              >
                {locations.map(location => (
                  <option key={location} value={location}>
                    {location === 'all' ? 'All Locations' : location}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                </svg>
              </div>
              <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          {/* Sort */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              <div className="flex items-center gap-1">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                </svg>
                Sort By
              </div>
            </label>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 pl-8 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm appearance-none cursor-pointer"
              >
                <option value="name">Name (A-Z)</option>
                <option value="price_low">Price (Low to High)</option>
                <option value="price_high">Price (High to Low)</option>
                <option value="location">Location</option>
              </select>
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                </svg>
              </div>
              <div className="absolute inset-y-0 right-0 pr-2 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Price Range - Input Fields */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            <div className="flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Price Range
            </div>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1.5">Min Price</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm font-medium">
                    {hostels[0]?.price_per_room?.currency === 'GHS' ? '₵' : '$'}
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  max={maxPrice}
                  value={priceRange[0]}
                  onChange={(e) => {
                    const value = Math.max(0, Math.min(maxPrice, parseInt(e.target.value) || 0));
                    if (value <= priceRange[1]) {
                      setPriceRange([value, priceRange[1]]);
                    }
                  }}
                  className="w-full pl-8 pr-3 py-2 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 text-sm"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1.5">Max Price</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-gray-500 text-sm font-medium">
                    {hostels[0]?.price_per_room?.currency === 'GHS' ? '₵' : '$'}
                  </span>
                </div>
                <input
                  type="number"
                  min="0"
                  max={maxPrice}
                  value={priceRange[1]}
                  onChange={(e) => {
                    const value = Math.max(0, Math.min(maxPrice, parseInt(e.target.value) || maxPrice));
                    if (value >= priceRange[0]) {
                      setPriceRange([priceRange[0], value]);
                    }
                  }}
                  className="w-full pl-8 pr-3 py-2 bg-white border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-200 text-sm"
                  placeholder={maxPrice.toLocaleString()}
                />
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Range: {hostels[0]?.price_per_room?.currency === 'GHS' ? '₵' : '$'}0 - {hostels[0]?.price_per_room?.currency === 'GHS' ? '₵' : '$'}{maxPrice.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Hostels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
            const inSelection = isInSelection(hostel._id);
            const primaryImageUrl = getPrimaryImageUrl(hostel.images);
            const currency = hostel.price_per_room?.currency || 'GHS';
            const currencySymbol = currency === 'GHS' ? '₵' : '$';

            return (
              <div
                key={hostel._id}
                className="group bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300 hover:scale-[1.02]"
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
                  
                  {/* Selection Badge */}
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
                      {hostel.totalRooms} Rooms
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {hostel.description}
                  </p>

                  {/* Location & School */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-500">
                      <svg className="h-4 w-4 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span className="line-clamp-1">{hostel.location?.city}, {hostel.location?.state}</span>
                    </div>
                    {hostel.associated_school && (
                      <div className="flex items-center text-sm text-gray-500">
                        <svg className="h-4 w-4 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                        </svg>
                        <span className="line-clamp-1">{hostel.associated_school}</span>
                      </div>
                    )}
                  </div>

                  {/* Price */}
                  <div className="bg-blue-50 rounded-lg p-3 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">{hostel.use_semester_pricing ? 'Semester Rate:' : 'Yearly Rate:'}</span>
                      <span className="font-bold text-blue-600">
                        {currencySymbol}{hostel.use_semester_pricing 
                          ? (hostel.price_per_room?.semester?.toLocaleString() || 'N/A')
                          : (hostel.price_per_room?.yearly?.toLocaleString() || 'N/A')}
                      </span>
                    </div>
                  </div>

                  {/* Amenities Preview */}
                  {hostel.amenities && hostel.amenities.length > 0 && (
                    <div className="mb-4">
                      <div className="flex flex-wrap gap-1">
                        {hostel.amenities.slice(0, 3).map((amenity, index) => (
                          <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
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
                  <div className="flex gap-2">
                    <button
                      onClick={() => navigate(`/student/hostel/${hostel._id}`)}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2 px-4 rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-200 font-medium text-sm"
                    >
                      View Details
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
                        disabled={addingToSelection === hostel._id}
                        className="px-4 py-2 border-2 border-green-300 text-green-700 rounded-lg hover:bg-green-50 transition duration-200 font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {addingToSelection === hostel._id ? 'Adding...' : 'Add to Selection'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default HostelListing;
