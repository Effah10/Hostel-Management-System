import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import { motion, AnimatePresence } from 'framer-motion';

const ManageRooms = ({ user }) => {
  const [hostels, setHostels] = useState([]);
  const [selectedHostel, setSelectedHostel] = useState(null);
  const [structure, setStructure] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(null);
  const [toast, setToast] = useState(null);
  // Block/Floor modals
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);
  const [showRenameBlockModal, setShowRenameBlockModal] = useState(false);
  const [showDeleteBlockModal, setShowDeleteBlockModal] = useState(false);
  const [showAddFloorModal, setShowAddFloorModal] = useState(false);
  const [showDeleteFloorModal, setShowDeleteFloorModal] = useState(false);
  const [viewMode, setViewMode] = useState('3d'); // '3d' or '2d'
  const [selectedBlock, setSelectedBlock] = useState(0);
  const [selectedFloor, setSelectedFloor] = useState(0);
  const [showBulkPricingModal, setShowBulkPricingModal] = useState(false);
  const [priceDisplayPreference, setPriceDisplayPreference] = useState(() => {
    // Get from localStorage or default to 'yearly'
    return localStorage.getItem('priceDisplayPreference') || 'yearly';
  });

  useEffect(() => {
    if (user && user.id) {
      fetchHostels();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (selectedHostel) {
      fetchStructure(selectedHostel._id);
      // Reset selections when hostel changes
      setSelectedBlock(0);
      setSelectedFloor(0);
    }
  }, [selectedHostel]);

  // Auto-select first block and floor when structure loads
  useEffect(() => {
    if (structure && structure.blocks && structure.blocks.length > 0) {
      // Ensure we have a valid block selected
      if (selectedBlock >= structure.blocks.length) {
        setSelectedBlock(0);
      }
      // Ensure we have a valid floor selected in current block
      const currentBlock = structure.blocks[selectedBlock];
      if (currentBlock && currentBlock.floors && currentBlock.floors.length > 0) {
        if (selectedFloor >= currentBlock.floors.length) {
          setSelectedFloor(0);
        }
      } else {
        setSelectedFloor(0);
      }
    }
  }, [structure, selectedBlock, selectedFloor]);

  const fetchHostels = async () => {
    if (!user || !user.id) {
      console.error('User not available for fetching hostels');
      setError('User information not available');
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      // Fetch hostels managed by this user
      const response = await api.get(`/hostels?manager_id=${user.id}`);
      
      if (response.data.success) {
        const hostelData = response.data.data?.docs || response.data.data || [];
        setHostels(hostelData);
        
        // Auto-select first hostel if available
        if (hostelData.length > 0) {
          setSelectedHostel(hostelData[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching hostels:', err);
      setError('Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };

  const fetchStructure = async (hostelId, forceRefresh = false) => {
    try {
      setLoading(true);
      setError(null);
      // Add cache-busting parameter to force fresh data
      const cacheBuster = forceRefresh ? `?t=${Date.now()}` : '';
      const response = await api.get(`/hostels/${hostelId}/structure${cacheBuster}`);
      if (response.data.success) {
        // Force React to re-render by creating a new object reference
        setStructure(null); // Clear first to force re-render
        setTimeout(() => {
          setStructure(response.data.data);
        }, 50);
      }
    } catch (err) {
      console.error('Error fetching structure:', err);
      setError(err.response?.data?.message || 'Failed to load hostel structure');
    } finally {
      setLoading(false);
    }
  };

  const handleRoomClick = (room) => {
    // Add block and floor from current context if not present in room object
    const roomWithLocation = {
      ...room,
      block: room.block || currentBlock?.name || '',
      floor: room.floor || currentFloor?.number || ''
    };
    setSelectedRoom(roomWithLocation);
    setShowEditModal(true);
  };

  const handleSaveRoom = async (roomData) => {
    try {
      const response = await api.put(`/rooms/${selectedRoom._id}`, roomData);
      if (response.data.success) {
        showToast('Room updated successfully', 'success');
        setShowEditModal(false);
        setSelectedRoom(null);
        if (selectedHostel) {
          // Force refresh with cache busting
          setTimeout(async () => {
            await fetchStructure(selectedHostel._id, true);
            window.dispatchEvent(new CustomEvent('roomsUpdated'));
          }, 300);
        }
      }
    } catch (err) {
      console.error('Error updating room:', err);
      showToast(err.response?.data?.message || 'Failed to update room', 'error');
    }
  };

  // Get unique capacities from all rooms in the structure
  const getUniqueCapacities = () => {
    if (!structure || !structure.blocks) return [];
    const capacities = new Set();
    structure.blocks.forEach(block => {
      block.floors.forEach(floor => {
        floor.rooms.forEach(room => {
          if (room.capacity) capacities.add(room.capacity);
        });
      });
    });
    return Array.from(capacities).sort((a, b) => a - b);
  };

  const handleBulkPriceUpdate = async (priceData) => {
    try {
      // Debug: Log what we're sending
      console.log('Bulk price update data:', priceData);
      
      const useSemesterPricing = selectedHostel?.use_semester_pricing || false;
      
      const price_updates = Object.keys(priceData)
        .filter(capacity => {
          const data = priceData[capacity];
          const semester = data.semester ? parseFloat(data.semester) : 0;
          const yearly = data.yearly ? parseFloat(data.yearly) : 0;
          return semester > 0 || yearly > 0;
        })
        .map(capacity => {
          // If semester pricing is disabled, always set semester_price to 0 or undefined
          const semester = useSemesterPricing && priceData[capacity].semester 
            ? parseFloat(priceData[capacity].semester) 
            : undefined;
          const yearly = priceData[capacity].yearly ? parseFloat(priceData[capacity].yearly) : undefined;
          const capacityNum = parseInt(capacity);
          console.log(`Preparing update for capacity ${capacityNum}: semester=${semester}, yearly=${yearly}`);
          return {
            capacity: capacityNum,
            semester_price: semester && semester > 0 ? semester : (useSemesterPricing ? undefined : 0),
            yearly_price: yearly && yearly > 0 ? yearly : undefined
          };
        });

      if (price_updates.length === 0) {
        showToast('Please enter at least one price greater than 0', 'error');
        return;
      }

      console.log('Sending price updates:', price_updates);

      const response = await api.put('/rooms/bulk-prices', {
        hostel_id: selectedHostel._id,
        price_updates
      });

      if (response.data.success) {
        console.log('Bulk update response:', response.data);
        
        // Show detailed information about what was matched and updated
        const updateDetails = response.data.data.updates
          .map(u => {
            if (u.rooms_matched === 0) {
              return `${u.capacity}-person: No rooms found`;
            } else if (u.rooms_updated === 0) {
              return `${u.capacity}-person: ${u.rooms_matched} rooms matched but already have these prices`;
            } else {
              return `${u.capacity}-person: ${u.rooms_updated}/${u.rooms_matched} rooms updated`;
            }
          })
          .join('; ');
        
        if (response.data.data.total_rooms_updated === 0) {
          const unmatched = response.data.data.updates
            .filter(u => u.rooms_matched === 0)
            .map(u => `${u.capacity}-person`)
            .join(', ');
          if (unmatched.length > 0) {
            showToast(`No rooms found for: ${unmatched}. Please check room capacities.`, 'warning');
          } else {
            showToast('No rooms were updated. Prices may already match the values you entered.', 'warning');
          }
        } else {
          showToast(
            `Updated ${response.data.data.total_rooms_updated} rooms. ${updateDetails}`,
            'success'
          );
        }
        
        setShowBulkPricingModal(false);
        
        // Force refresh the structure - wait a bit longer to ensure DB is updated
        if (selectedHostel) {
          setTimeout(async () => {
            await fetchStructure(selectedHostel._id, true); // Force refresh with cache busting
            window.dispatchEvent(new CustomEvent('roomsUpdated'));
          }, 1000);
        }
      }
    } catch (err) {
      console.error('Error updating bulk prices:', err);
      showToast(err.response?.data?.message || 'Failed to update prices', 'error');
    }
  };

  const handleAddRoom = async (roomData, blockName, floorNumber) => {
    try {
      const response = await api.post('/rooms', {
        ...roomData,
        hostel_id: selectedHostel._id,
        block: blockName || 'Main',
        floor: floorNumber || 1,
        available_slots: roomData.capacity,
        is_available: true,
        status: 'available'
      });
      if (response.data.success) {
        showToast('Room added successfully', 'success');
        setShowAddModal(false);
        if (selectedHostel) {
          await fetchStructure(selectedHostel._id); // Refresh data
          // Notify other components to refresh
          window.dispatchEvent(new CustomEvent('roomsUpdated'));
        }
      }
    } catch (err) {
      console.error('Error adding room:', err);
      showToast(err.response?.data?.message || 'Failed to add room', 'error');
    }
  };

  const handleDeleteRoom = async (roomId) => {
    try {
      const response = await api.delete(`/rooms/${roomId}`);
      if (response.data.success) {
        showToast('Room deleted successfully', 'success');
        setDeletingRoom(null);
        if (selectedHostel) {
          await fetchStructure(selectedHostel._id); // Refresh data
          // Notify other components to refresh
          window.dispatchEvent(new CustomEvent('roomsUpdated'));
        }
      }
    } catch (err) {
      console.error('Error deleting room:', err);
      showToast(err.response?.data?.message || 'Failed to delete room', 'error');
      setDeletingRoom(null);
    }
  };

  // Block/Floor handlers calling backend APIs
  const handleCreateBlock = async ({ name, floors }) => {
    if (!selectedHostel) return;
    try {
      const trimmedName = name?.trim();
      if (!trimmedName) {
        showToast('Block name is required', 'error');
        return;
      }
      const response = await api.post(`/rooms/hostels/${selectedHostel._id}/blocks`, { 
        name: trimmedName, 
        floors: Array.isArray(floors) ? floors.map(f => ({
          number: parseInt(f.number) || 1,
          roomsCount: parseInt(f.roomsCount) || 1,
          capacity: parseInt(f.capacity) || 2,
          gender: f.gender || 'mixed'
        })) : []
      });
      if (response.data.success) {
        showToast('Block created successfully', 'success');
        setShowAddBlockModal(false);
        await fetchStructure(selectedHostel._id);
        window.dispatchEvent(new CustomEvent('roomsUpdated'));
      }
    } catch (err) {
      console.error('Error creating block:', err);
      showToast(err.response?.data?.message || 'Failed to create block', 'error');
    }
  };

  const handleRenameBlock = async ({ newName }) => {
    if (!selectedHostel || !currentBlock) return;
    try {
      const trimmedNewName = newName?.trim();
      if (!trimmedNewName) {
        showToast('Block name cannot be empty', 'error');
        return;
      }
      if (trimmedNewName === currentBlock.name) {
        showToast('New name must be different from current name', 'error');
        return;
      }
      const encodedBlockName = encodeURIComponent(currentBlock.name);
      const response = await api.patch(`/rooms/hostels/${selectedHostel._id}/blocks/${encodedBlockName}`, { newName: trimmedNewName });
      if (response.data.success) {
        showToast('Block renamed successfully', 'success');
        setShowRenameBlockModal(false);
        await fetchStructure(selectedHostel._id);
        window.dispatchEvent(new CustomEvent('roomsUpdated'));
      }
    } catch (err) {
      console.error('Error renaming block:', err);
      showToast(err.response?.data?.message || 'Failed to rename block', 'error');
    }
  };

  const handleDeleteBlock = async () => {
    if (!selectedHostel || !currentBlock) return;
    try {
      const encodedBlockName = encodeURIComponent(currentBlock.name);
      const response = await api.delete(`/rooms/hostels/${selectedHostel._id}/blocks/${encodedBlockName}`);
      if (response.data.success) {
        showToast('Block deleted successfully', 'success');
        setShowDeleteBlockModal(false);
        setSelectedBlock(0);
        setSelectedFloor(0);
        await fetchStructure(selectedHostel._id);
        window.dispatchEvent(new CustomEvent('roomsUpdated'));
      }
    } catch (err) {
      console.error('Error deleting block:', err);
      showToast(err.response?.data?.message || 'Failed to delete block', 'error');
      setShowDeleteBlockModal(false);
    }
  };

  const handleAddFloor = async ({ number, roomsCount, capacity, gender }) => {
    if (!selectedHostel || !currentBlock) return;
    try {
      const encodedBlockName = encodeURIComponent(currentBlock.name);
      const response = await api.post(`/rooms/hostels/${selectedHostel._id}/blocks/${encodedBlockName}/floors`, {
        number: parseInt(number),
        roomsCount: parseInt(roomsCount),
        capacity: parseInt(capacity),
        gender: gender || 'mixed'
      });
      if (response.data.success) {
        showToast('Floor added successfully', 'success');
        setShowAddFloorModal(false);
        await fetchStructure(selectedHostel._id);
        window.dispatchEvent(new CustomEvent('roomsUpdated'));
      }
    } catch (err) {
      console.error('Error adding floor:', err);
      showToast(err.response?.data?.message || 'Failed to add floor', 'error');
    }
  };

  const handleDeleteFloor = async () => {
    if (!selectedHostel || !currentBlock || !currentFloor) return;
    try {
      const encodedBlockName = encodeURIComponent(currentBlock.name);
      const response = await api.delete(`/rooms/hostels/${selectedHostel._id}/blocks/${encodedBlockName}/floors/${currentFloor.number}`);
      if (response.data.success) {
        showToast('Floor deleted successfully', 'success');
        setShowDeleteFloorModal(false);
        setSelectedFloor(0);
        await fetchStructure(selectedHostel._id);
        window.dispatchEvent(new CustomEvent('roomsUpdated'));
      }
    } catch (err) {
      console.error('Error deleting floor:', err);
      showToast(err.response?.data?.message || 'Failed to delete floor', 'error');
      setShowDeleteFloorModal(false);
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const closeToast = () => {
    setToast(null);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return 'bg-green-300 border-green-400 text-green-900';
      case 'booked':
        return 'bg-red-400 border-red-500 text-red-900';
      case 'partially_booked':
        return 'bg-yellow-300 border-yellow-400 text-yellow-900';
      case 'maintenance':
        return 'bg-gray-400 border-gray-500 text-gray-900';
      case 'reserved':
        return 'bg-blue-300 border-blue-400 text-blue-900';
      default:
        return 'bg-gray-200 border-gray-300 text-gray-800';
    }
  };

  if (loading && !structure) {
    return (
      <div className="flex justify-center items-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (error && !structure) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  // If no hostels
  if (hostels.length === 0 && !loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
        <div className="max-w-md mx-auto">
          <svg className="mx-auto h-24 w-24 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
          </svg>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Hostels Yet</h3>
          <p className="text-gray-600 mb-6">
            You need to create a hostel first before managing rooms.
          </p>
        </div>
      </div>
    );
  }

  // Safely get current block and floor with fallbacks
  const currentBlock = structure?.blocks && structure.blocks.length > 0 
    ? structure.blocks[selectedBlock] || structure.blocks[0] 
    : null;
  const currentFloor = currentBlock?.floors && currentBlock.floors.length > 0
    ? currentBlock.floors[selectedFloor] || currentBlock.floors[0]
    : null;
  const currentRooms = currentFloor?.rooms || [];
  
  // Debug logging (remove in production)
  if (process.env.NODE_ENV === 'development' && structure) {
    console.log('ManageRooms Debug:', {
      hasStructure: !!structure,
      blocksCount: structure.blocks?.length || 0,
      selectedBlock,
      currentBlock: currentBlock?.name,
      floorsCount: currentBlock?.floors?.length || 0,
      selectedFloor,
      currentFloor: currentFloor?.number,
      roomsCount: currentRooms.length
    });
  }

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}

      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg border border-gray-200 p-6">
        <div className="mb-4">
          <h2 className="text-3xl font-bold">Manage Rooms</h2>
          <p className="text-blue-100">View and manage all rooms across your hostels</p>
        </div>

        {/* Hostel Selector */}
        {hostels.length > 1 && (
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold">Select Hostel:</span>
            <select
              value={selectedHostel?._id || ''}
              onChange={(e) => {
                const hostel = hostels.find(h => h._id === e.target.value);
                setSelectedHostel(hostel);
                setSelectedBlock(0);
                setSelectedFloor(0);
              }}
              className="px-4 py-2 rounded-lg bg-white text-gray-900 font-medium focus:ring-2 focus:ring-blue-300"
            >
              {hostels.map((hostel) => (
                <option key={hostel._id} value={hostel._id}>
                  {hostel.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {selectedHostel && (
          <div className="mt-4">
            <p className="text-sm opacity-90">
              📍 {selectedHostel.location?.city}, {selectedHostel.location?.state}
            </p>
          </div>
        )}
      </div>

      {/* Loading Structure */}
      {loading && structure && (
        <div className="flex justify-center items-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {/* No Structure State */}
      {!loading && selectedHostel && !structure && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
          <div className="max-w-md mx-auto">
            <svg className="mx-auto h-24 w-24 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
            </svg>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Rooms Structure Yet</h3>
            <p className="text-gray-600 mb-6">
              This hostel doesn't have any rooms yet. Create rooms using the 3D Builder.
            </p>
          </div>
        </div>
      )}

      {/* Main Content */}
      {!loading && structure && (
        <>
          {/* Legend */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Room Status Legend</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-300 border border-green-400 rounded"></div>
                <span className="text-xs text-gray-600">Available</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-400 border border-red-500 rounded"></div>
                <span className="text-xs text-gray-600">Booked</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-300 border border-yellow-400 rounded"></div>
                <span className="text-xs text-gray-600">Partial</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-400 border border-gray-500 rounded"></div>
                <span className="text-xs text-gray-600">Maintenance</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-300 border border-blue-400 rounded"></div>
                <span className="text-xs text-gray-600">Reserved</span>
              </div>
            </div>
          </div>

          {/* Stats Summary */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                <div className="text-2xl font-bold text-blue-600">
                  {structure.blocks?.reduce((sum, b) => sum + b.floors.reduce((s, f) => s + f.rooms.length, 0), 0) || 0}
                </div>
                <div className="text-sm text-gray-600">Total Rooms</div>
              </div>
              <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                <div className="text-2xl font-bold text-green-600">
                  {structure.blocks?.reduce((sum, b) => 
                    sum + b.floors.reduce((s, f) => 
                      s + f.rooms.filter(r => r.is_available && r.available_slots > 0).length, 0), 0) || 0}
                </div>
                <div className="text-sm text-gray-600">Available</div>
              </div>
              <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                <div className="text-2xl font-bold text-red-600">
                  {structure.blocks?.reduce((sum, b) => 
                    sum + b.floors.reduce((s, f) => 
                      s + f.rooms.filter(r => r.status === 'booked').length, 0), 0) || 0}
                </div>
                <div className="text-sm text-gray-600">Occupied</div>
              </div>
              <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                <div className="text-2xl font-bold text-gray-600">
                  {structure.blocks?.reduce((sum, b) => 
                    sum + b.floors.reduce((s, f) => 
                      s + f.rooms.filter(r => r.status === 'maintenance').length, 0), 0) || 0}
                </div>
                <div className="text-sm text-gray-600">Maintenance</div>
              </div>
            </div>
            
            {/* Bulk Pricing Button and Price Display Preference */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <label className="text-sm font-semibold text-gray-700">Display Price:</label>
                <select
                  value={priceDisplayPreference}
                  onChange={(e) => {
                    const preference = e.target.value;
                    setPriceDisplayPreference(preference);
                    localStorage.setItem('priceDisplayPreference', preference);
                  }}
                  className="px-3 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 font-medium bg-white"
                >
                  <option value="semester">Semester</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <button
                onClick={() => setShowBulkPricingModal(true)}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 font-medium transition-all flex items-center gap-2 shadow-md hover:shadow-lg"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Set Bulk Prices
              </button>
            </div>
          </div>

          {/* Block and Floor Navigation */}
          {structure.blocks && structure.blocks.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
              <div className="flex flex-wrap gap-4 items-center">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-gray-700">Block:</span>
                  <div className="flex gap-2">
                    {structure.blocks.map((block, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedBlock(idx);
                          setSelectedFloor(0);
                        }}
                        className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                          selectedBlock === idx
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {block.name}
                      </button>
                    ))}
                  </div>
                </div>

                {currentBlock && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-700">Floor:</span>
                    <div className="flex gap-2">
                      {currentBlock.floors?.map((floor, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedFloor(idx)}
                          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                            selectedFloor === idx
                              ? 'bg-purple-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {floor.number}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Block & Floor actions */}
                <div className="ml-auto flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowAddBlockModal(true)}
                    className="px-3 py-1 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    + Add Block
                  </button>
                  {currentBlock && (
                    <>
                      <button
                        onClick={() => setShowRenameBlockModal(true)}
                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        Rename Block
                      </button>
                      <button
                        onClick={() => setShowDeleteBlockModal(true)}
                        className="px-3 py-1 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
                      >
                        Delete Block
                      </button>
                      <button
                        onClick={() => setShowAddFloorModal(true)}
                        className="px-3 py-1 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                      >
                        + Add Floor
                      </button>
                      {currentFloor && (
                        <button
                          onClick={() => setShowDeleteFloorModal(true)}
                          className="px-3 py-1 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                        >
                          Delete Floor
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* View Mode Toggle */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <h3 className="text-xl font-bold text-gray-900">
                {currentBlock && currentFloor 
                  ? `Block ${currentBlock.name} - Floor ${currentFloor.number}`
                  : structure && structure.blocks && structure.blocks.length > 0
                  ? 'Select a block and floor'
                  : 'No structure available'}
              </h3>
              <div className="flex items-center gap-4 flex-wrap">
                {currentBlock && currentFloor ? (
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 font-medium transition-all flex items-center gap-2 shadow-lg"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Room
                  </button>
                ) : structure && structure.blocks && structure.blocks.length > 0 ? (
                  <div className="px-4 py-2 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm">
                    Please select a block and floor above to add rooms
                  </div>
                ) : null}
                <span className="text-sm font-semibold text-gray-700">View:</span>
                <div className="flex bg-gray-100 rounded-lg p-1">
                  <button
                    onClick={() => setViewMode('3d')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      viewMode === '3d' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    3D Grid
                  </button>
                  <button
                    onClick={() => setViewMode('2d')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      viewMode === '2d' ? 'bg-purple-600 text-white' : 'text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    2D List
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 3D Grid View */}
          {viewMode === '3d' && (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
              {currentRooms.length > 0 ? (
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
                  {currentRooms.map((room, index) => (
                    <motion.div
                      key={`${room._id}-${room.price?.semester || 0}-${room.price?.yearly || 0}-${index}`}
                      className={`relative rounded-lg p-2 shadow-md cursor-pointer transition-all duration-200 border-2 ${getStatusColor(room.status)} group`}
                      whileHover={{ scale: 1.05, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        const roomWithLocation = {
                          ...room,
                          block: room.block || currentBlock?.name || '',
                          floor: room.floor || currentFloor?.number || ''
                        };
                        handleRoomClick(roomWithLocation);
                      }}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: "spring", stiffness: 200 }}
                    >
                      <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity z-10 flex gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const roomWithLocation = {
                              ...room,
                              block: room.block || currentBlock?.name || '',
                              floor: room.floor || currentFloor?.number || ''
                            };
                            handleRoomClick(roomWithLocation);
                          }}
                          className="bg-blue-500 text-white rounded-full p-1 hover:bg-blue-600"
                          title="Edit room"
                        >
                          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingRoom(room);
                          }}
                          className="bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                          title="Delete room"
                        >
                          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-xs mb-1">{room.room_number}</p>
                        <p className="text-xs">{room.occupants_count || 0}/{room.capacity}</p>
                        <p className="text-xs font-semibold">
                          ₵{priceDisplayPreference === 'semester' 
                            ? (room.price?.semester || 0) 
                            : (room.price?.yearly || 0)}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  No rooms on this floor yet
                </div>
              )}
            </div>
          )}

          {/* 2D List View */}
          {viewMode === '2d' && (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Room</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Capacity</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Occupants</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Price</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Gender</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {currentRooms.map((room, index) => (
                      <motion.tr
                        key={`${room._id}-${room.price?.semester || 0}-${room.price?.yearly || 0}-${index}`}
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => {
                          const roomWithLocation = {
                            ...room,
                            block: room.block || currentBlock?.name || '',
                            floor: room.floor || currentFloor?.number || ''
                          };
                          handleRoomClick(roomWithLocation);
                        }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        <td className="px-4 py-3 text-sm font-semibold">{room.room_number}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{room.capacity}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {room.occupants_count || 0} / {room.capacity}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          ₵{priceDisplayPreference === 'semester' 
                            ? (room.price?.semester || 0) 
                            : (room.price?.yearly || 0)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            room.status === 'available' ? 'bg-green-100 text-green-800' :
                            room.status === 'booked' ? 'bg-red-100 text-red-800' :
                            room.status === 'maintenance' ? 'bg-gray-100 text-gray-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {room.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 capitalize">
                          {room.gender === 'male' ? '♂' : room.gender === 'female' ? '♀' : room.gender}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const roomWithLocation = {
                                  ...room,
                                  block: room.block || currentBlock?.name || '',
                                  floor: room.floor || currentFloor?.number || ''
                                };
                                handleRoomClick(roomWithLocation);
                              }}
                              className="px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium transition-colors"
                              title="Edit room details"
                            >
                              Edit
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingRoom(room);
                              }}
                              className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 text-xs font-medium transition-colors"
                              title="Delete room"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {showEditModal && selectedRoom && (
          <EditRoomModal
            room={selectedRoom}
            onClose={() => {
              setShowEditModal(false);
              setSelectedRoom(null);
            }}
            onSave={handleSaveRoom}
          />
        )}
      </AnimatePresence>

      {/* Bulk Pricing Modal */}
      <AnimatePresence>
        {showBulkPricingModal && selectedHostel && (
          <BulkPricingModal
            hostelId={selectedHostel._id}
            useSemesterPricing={selectedHostel.use_semester_pricing || false}
            capacities={getUniqueCapacities()}
            structure={structure}
            onClose={() => {
              setShowBulkPricingModal(false);
            }}
            onSave={handleBulkPriceUpdate}
          />
        )}
      </AnimatePresence>

      {/* Add Block Modal */}
      <AnimatePresence>
        {showAddBlockModal && (
          <AddBlockModal
            onClose={() => setShowAddBlockModal(false)}
            onSave={handleCreateBlock}
          />
        )}
      </AnimatePresence>

      {/* Rename Block Modal */}
      <AnimatePresence>
        {showRenameBlockModal && currentBlock && (
          <RenameBlockModal
            currentName={currentBlock.name}
            onClose={() => setShowRenameBlockModal(false)}
            onSave={handleRenameBlock}
          />
        )}
      </AnimatePresence>

      {/* Delete Block Confirmation */}
      <AnimatePresence>
        {showDeleteBlockModal && currentBlock && (
          <ConfirmModal
            title="Delete Block"
            message={`Are you sure you want to delete block ${currentBlock.name}? This will remove all rooms in this block if none are occupied.`}
            confirmLabel="Delete Block"
            confirmClass="bg-red-600 hover:bg-red-700"
            onClose={() => setShowDeleteBlockModal(false)}
            onConfirm={handleDeleteBlock}
          />
        )}
      </AnimatePresence>

      {/* Add Floor Modal */}
      <AnimatePresence>
        {showAddFloorModal && currentBlock && (
          <AddFloorModal
            block={currentBlock.name}
            suggestedNumber={(currentBlock.floors?.[currentBlock.floors.length - 1]?.number || 0) + 1}
            onClose={() => setShowAddFloorModal(false)}
            onSave={handleAddFloor}
          />
        )}
      </AnimatePresence>

      {/* Delete Floor Confirmation */}
      <AnimatePresence>
        {showDeleteFloorModal && currentBlock && currentFloor && (
          <ConfirmModal
            title="Delete Floor"
            message={`Delete floor ${currentFloor.number} in block ${currentBlock.name}?`}
            confirmLabel="Delete Floor"
            confirmClass="bg-gray-700 hover:bg-gray-800"
            onClose={() => setShowDeleteFloorModal(false)}
            onConfirm={handleDeleteFloor}
          />
        )}
      </AnimatePresence>
      {/* Add Room Modal */}
      <AnimatePresence>
        {showAddModal && currentBlock && currentFloor && (
          <AddRoomModal
            block={currentBlock.name}
            floor={currentFloor.number}
            onClose={() => setShowAddModal(false)}
            onSave={(roomData) => handleAddRoom(roomData, currentBlock.name, currentFloor.number)}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingRoom && (
          <DeleteRoomConfirmationModal
            room={deletingRoom}
            onClose={() => setDeletingRoom(null)}
            onConfirm={() => handleDeleteRoom(deletingRoom._id)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// Generic Confirm Modal
const ConfirmModal = ({ title, message, confirmLabel, confirmClass, onClose, onConfirm }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6"
      >
        <div className="flex items-center mb-4">
          <div className="flex-shrink-0">
            <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-lg font-medium text-gray-900">{title}</h3>
          </div>
        </div>
        <p className="text-sm text-gray-700 mb-6">{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50">Cancel</button>
          <button onClick={onConfirm} className={`px-4 py-2 text-white rounded-md ${confirmClass}`}>{confirmLabel}</button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// Add Block Modal
const AddBlockModal = ({ onClose, onSave }) => {
  const [name, setName] = useState('A');
  const [roomsCount, setRoomsCount] = useState(10);
  const [capacity, setCapacity] = useState(2);
  const [gender, setGender] = useState('mixed');
  const [floorNumber, setFloorNumber] = useState(1);

  const submit = (e) => {
    e.preventDefault();
    onSave({ name, floors: [{ number: floorNumber, roomsCount, capacity, gender }] });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-2xl font-bold text-gray-900">Add Block</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Block Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">First Floor</label>
              <input type="number" value={floorNumber} onChange={(e) => setFloorNumber(parseInt(e.target.value)||1)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Rooms</label>
              <input type="number" value={roomsCount} onChange={(e) => setRoomsCount(parseInt(e.target.value)||1)} min="1" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Capacity</label>
              <input type="number" value={capacity} onChange={(e) => setCapacity(parseInt(e.target.value)||1)} min="1" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                <option value="mixed">Mixed</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold">Create Block</button>
            <button type="button" onClick={onClose} className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

// Rename Block Modal
const RenameBlockModal = ({ currentName, onClose, onSave }) => {
  const [newName, setNewName] = useState(currentName);
  
  // Reset state when currentName changes
  useEffect(() => {
    setNewName(currentName);
  }, [currentName]);
  
  const submit = (e) => { 
    e.preventDefault(); 
    if (!newName || !newName.trim()) {
      return;
    }
    onSave({ newName }); 
  };
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-2xl font-bold text-gray-900">Rename Block</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700"><svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Current Name</label>
            <input value={currentName} disabled className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">New Name <span className="text-red-500">*</span></label>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" required minLength={1} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold">Rename</button>
            <button type="button" onClick={onClose} className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

// Add Floor Modal
const AddFloorModal = ({ block, suggestedNumber, onClose, onSave }) => {
  const [number, setNumber] = useState(suggestedNumber || 1);
  const [roomsCount, setRoomsCount] = useState(10);
  const [capacity, setCapacity] = useState(2);
  const [gender, setGender] = useState('mixed');
  const submit = (e) => { e.preventDefault(); onSave({ number, roomsCount, capacity, gender }); };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-2xl font-bold text-gray-900">Add Floor to Block {block}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700"><svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Floor Number</label>
              <input type="number" value={number} onChange={(e) => setNumber(parseInt(e.target.value)||1)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Rooms</label>
              <input type="number" value={roomsCount} onChange={(e) => setRoomsCount(parseInt(e.target.value)||1)} min="1" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Capacity</label>
              <input type="number" value={capacity} onChange={(e) => setCapacity(parseInt(e.target.value)||1)} min="1" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500">
                <option value="mixed">Mixed</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold">Add Floor</button>
            <button type="button" onClick={onClose} className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

// Edit Room Modal Component
const EditRoomModal = ({ room, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    room_number: room.room_number || '',
    status: room.status,
    maintenance_status: room.maintenance_status || 'good',
    capacity: room.capacity,
    block: room.block || '',
    floor: room.floor || '',
    price: {
      semester: room.price?.semester || 0,
      yearly: room.price?.yearly || 0
    }
  });

  // Update formData when room prop changes (when user clicks on a different room)
  useEffect(() => {
    if (room) {
      setFormData({
        room_number: room.room_number || '',
        status: room.status || 'available',
        maintenance_status: room.maintenance_status || 'good',
        capacity: room.capacity || 1,
        block: room.block || '',
        floor: room.floor || '',
        price: {
          semester: room.price?.semester || 0,
          yearly: room.price?.yearly || 0
        }
      });
    }
  }, [room]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes('.')) {
      const parts = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parts[0]]: {
          ...prev[parts[0]],
          [parts[1]]: parseFloat(value) || 0
        }
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800 border-green-200';
      case 'booked': return 'bg-red-100 text-red-800 border-red-200';
      case 'partially_booked': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'maintenance': return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'reserved': return 'bg-blue-100 text-blue-800 border-blue-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getMaintenanceColor = (status) => {
    switch (status) {
      case 'good': return 'bg-green-100 text-green-800 border-green-200';
      case 'needs_maintenance': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'under_repair': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full my-8 max-h-[90vh] flex flex-col"
      >
        {/* Header - Fixed */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-2xl p-6 flex-shrink-0">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-2xl font-bold mb-1">Edit Room Details</h3>
              <p className="text-blue-100 text-sm">Update room information and settings</p>
            </div>
            <button 
              onClick={onClose} 
              className="text-white hover:bg-white/20 rounded-full p-2 transition-colors"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Room Information Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
              <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <h4 className="text-lg font-semibold text-gray-900">Room Information</h4>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Room Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="room_number"
                  value={formData.room_number}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="e.g., B105, A101, etc."
                />
              </div>
              <p className="mt-1.5 text-xs text-gray-500 flex items-center gap-1">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Customize your room identifier
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Capacity (Bed Space) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <input
                  type="number"
                  name="capacity"
                  value={formData.capacity}
                  onChange={handleChange}
                  min="1"
                  required
                  className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  placeholder="Enter room capacity"
                />
              </div>
              <p className="mt-1.5 text-xs text-gray-500">
                This represents the total number of bed spaces in the room. Changing from 2 to 4 means the room can now accommodate 4 people.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Block <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    name="block"
                    value={formData.block}
                    onChange={handleChange}
                    required
                    className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    placeholder="e.g., A, B, Main"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Floor <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                  </div>
                  <input
                    type="number"
                    name="floor"
                    value={formData.floor || ''}
                    onChange={handleChange}
                    min="0"
                    required
                    className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    placeholder="e.g., 1, 2, 3"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Status & Maintenance Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
              <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h4 className="text-lg font-semibold text-gray-900">Status & Maintenance</h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Room Status</label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all ${getStatusColor(formData.status)}`}
                >
                  <option value="available">Available</option>
                  <option value="booked">Booked</option>
                  <option value="partially_booked">Partially Booked</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="reserved">Reserved</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Maintenance Status</label>
                <select
                  name="maintenance_status"
                  value={formData.maintenance_status}
                  onChange={handleChange}
                  className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all ${getMaintenanceColor(formData.maintenance_status)}`}
                >
                  <option value="good">Good</option>
                  <option value="needs_maintenance">Needs Maintenance</option>
                  <option value="under_repair">Under Repair</option>
                </select>
              </div>
            </div>
          </div>

          {/* Pricing Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-200">
              <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h4 className="text-lg font-semibold text-gray-900">Pricing</h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Semester Price (₵)</label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 font-medium">₵</div>
                  <input
                    type="number"
                    name="price.semester"
                    value={formData.price.semester}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Yearly Price (₵)</label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 font-medium">₵</div>
                  <input
                    type="number"
                    name="price.yearly"
                    value={formData.price.yearly}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    placeholder="0.00"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Room Details Info Card */}
          <div className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-xl p-5 border-2 border-gray-200">
            <div className="flex items-center gap-2 mb-3">
              <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h4 className="text-sm font-semibold text-gray-900">Additional Information</h4>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-gray-600 font-medium">Gender:</span>
                <span className="text-gray-900 font-semibold capitalize">{room.gender || 'Mixed'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 font-medium">Occupants:</span>
                <span className="text-gray-900 font-semibold">{room.occupants_count || 0} / {formData.capacity}</span>
              </div>
            </div>
          </div>

        </form>

        {/* Action Buttons - Fixed at bottom */}
        <div className="flex gap-3 p-6 pt-4 border-t border-gray-200 bg-white rounded-b-2xl flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 font-semibold transition-all duration-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              handleSubmit(e);
            }}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-semibold transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            Save Changes
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// Add Room Modal Component
// Bulk Pricing Modal Component
const BulkPricingModal = ({ hostelId, useSemesterPricing, capacities, structure, onClose, onSave }) => {
  const [pricingData, setPricingData] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Initialize pricing data for each capacity with existing prices
    const initialData = {};
    capacities.forEach(capacity => {
      // Find the first room with this capacity to get current prices
      let existingPrices = { yearly: '' };
      if (useSemesterPricing) {
        existingPrices.semester = '';
      }
      if (structure && structure.blocks) {
        for (const block of structure.blocks) {
          for (const floor of block.floors) {
            const roomWithCapacity = floor.rooms.find(r => r.capacity === capacity);
            if (roomWithCapacity && roomWithCapacity.price) {
              existingPrices = {
                yearly: roomWithCapacity.price.yearly || ''
              };
              if (useSemesterPricing) {
                existingPrices.semester = roomWithCapacity.price.semester || '';
              }
              break;
            }
          }
          if (existingPrices.yearly || (useSemesterPricing && existingPrices.semester)) break;
        }
      }
      initialData[capacity] = existingPrices;
    });
    setPricingData(initialData);
  }, [capacities, structure, useSemesterPricing]);

  const handleChange = (capacity, field, value) => {
    setPricingData(prev => ({
      ...prev,
      [capacity]: {
        ...prev[capacity],
        [field]: value
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      // If semester pricing is disabled, ensure semester prices are set to 0 or removed
      const dataToSave = { ...pricingData };
      if (!useSemesterPricing) {
        Object.keys(dataToSave).forEach(capacity => {
          if (dataToSave[capacity].semester !== undefined) {
            delete dataToSave[capacity].semester;
          }
        });
      }
      await onSave(dataToSave);
    } finally {
      setSaving(false);
    }
  };


  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">Set Bulk Room Prices</h2>
              <p className="text-purple-100 mt-1">Update prices for all rooms by capacity</p>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:text-gray-200 transition-colors"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-6">
            {capacities.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No rooms found in this hostel.</p>
              </div>
            ) : (
              capacities.map(capacity => (
                <div
                  key={capacity}
                  className="border-2 border-gray-200 rounded-xl p-5 hover:border-purple-300 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="bg-gradient-to-br from-purple-500 to-blue-500 text-white rounded-lg p-3">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {capacity} {capacity === 1 ? 'Person' : 'People'} Rooms
                      </h3>
                      <p className="text-sm text-gray-500">All {capacity}-person rooms will be updated</p>
                    </div>
                  </div>

                  <div className={`grid ${useSemesterPricing ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'} gap-4`}>
                    {useSemesterPricing && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Semester Price <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={pricingData[capacity]?.semester || ''}
                            onChange={(e) => handleChange(capacity, 'semester', e.target.value)}
                            className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                            placeholder="e.g., 4000"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Yearly Price <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={pricingData[capacity]?.yearly || ''}
                          onChange={(e) => handleChange(capacity, 'yearly', e.target.value)}
                          className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                          placeholder="e.g., 8000"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || capacities.length === 0}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl hover:from-purple-700 hover:to-blue-700 font-medium transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saving ? (
                <>
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Updating...
                </>
              ) : (
                <>
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Update All Prices
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

const AddRoomModal = ({ block, floor, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    room_number: '',
    type: 'double',
    capacity: 2,
    gender: 'mixed',
    price: {
      semester: 0,
      yearly: 0
    },
    maintenance_status: 'good'
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes('.')) {
      const parts = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parts[0]]: {
          ...prev[parts[0]],
          [parts[1]]: parseFloat(value) || 0
        }
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.room_number.trim()) {
      alert('Please enter a room number');
      return;
    }
    onSave(formData);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6"
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-2xl font-bold text-gray-900">Add New Room</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mb-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-gray-700">
            <strong>Block:</strong> {block} | <strong>Floor:</strong> {floor}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Room Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="room_number"
              value={formData.room_number}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., A101, 101, etc."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Type</label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="triple">Triple</option>
                <option value="quad">Quad</option>
                <option value="dormitory">Dormitory</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Capacity</label>
              <input
                type="number"
                name="capacity"
                value={formData.capacity}
                onChange={handleChange}
                min="1"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Gender</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="mixed">Mixed</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Semester Price</label>
              <input
                type="number"
                name="price.semester"
                value={formData.price.semester}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Yearly Price</label>
              <input
                type="number"
                name="price.yearly"
                value={formData.price.yearly}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold transition-colors"
            >
              Add Room
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

// Delete Room Confirmation Modal
const DeleteRoomConfirmationModal = ({ room, onClose, onConfirm }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6"
      >
        <div className="flex items-center mb-4">
          <div className="flex-shrink-0">
            <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-lg font-medium text-gray-900">Delete Room</h3>
          </div>
        </div>

        <div className="mb-6">
          <p className="text-sm text-gray-600">
            Are you sure you want to delete <strong>Room {room.room_number}</strong>? This action cannot be undone.
          </p>
          {room.occupants_count > 0 && (
            <p className="text-sm text-red-600 mt-2">
              ⚠️ Warning: This room has {room.occupants_count} occupant(s). They must be moved before deletion.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={room.occupants_count > 0}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {room.occupants_count > 0 ? 'Cannot Delete' : 'Delete Room'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default ManageRooms;

