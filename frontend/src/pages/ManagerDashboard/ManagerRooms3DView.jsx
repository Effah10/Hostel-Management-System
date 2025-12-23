import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import LoadingSpinner from '../../components/shared/LoadingSpinner';
import Toast from '../../components/shared/Toast';
import { motion, AnimatePresence } from 'framer-motion';

const ManagerRooms3DView = () => {
  const { hostelId } = useParams();
  const navigate = useNavigate();
  const [structure, setStructure] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [viewMode, setViewMode] = useState('3d'); // '3d' or '2d'
  const [selectedBlock, setSelectedBlock] = useState(0);
  const [selectedFloor, setSelectedFloor] = useState(0);

  useEffect(() => {
    if (hostelId) {
      fetchStructure();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostelId]);

  const fetchStructure = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/hostels/${hostelId}/structure`);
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

  const handleRoomClick = (room, blockName = null, floorNumber = null) => {
    // Add block and floor from current context if not present in room object
    const currentBlockName = blockName || structure?.blocks?.[selectedBlock]?.name || '';
    const currentFloorNum = floorNumber || structure?.blocks?.[selectedBlock]?.floors?.[selectedFloor]?.number || '';
    
    const roomWithLocation = {
      ...room,
      block: room.block || currentBlockName,
      floor: room.floor || currentFloorNum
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
        fetchStructure(); // Refresh data
      }
    } catch (err) {
      console.error('Error updating room:', err);
      showToast(err.response?.data?.message || 'Failed to update room', 'error');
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

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !structure) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error || 'Hostel structure not found'}</p>
          </div>
        </div>
      </div>
    );
  }

  const currentBlock = structure.blocks[selectedBlock];
  const currentFloor = currentBlock?.floors[selectedFloor];
  const currentRooms = currentFloor?.rooms || [];

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}

      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-3xl font-bold">{structure.name} - Rooms Management</h2>
            <p className="text-blue-100">View and manage all rooms in 3D layout</p>
          </div>
          <button
            onClick={() => navigate(-1)}
            className="text-white hover:bg-white hover:bg-opacity-20 rounded-lg px-4 py-2 transition-colors"
          >
            ← Back
          </button>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold">View Mode:</span>
          <div className="flex bg-white bg-opacity-20 rounded-lg p-1">
            <button
              onClick={() => setViewMode('3d')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === '3d' ? 'bg-white text-blue-600' : 'text-white'
              }`}
            >
              3D Grid
            </button>
            <button
              onClick={() => setViewMode('2d')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === '2d' ? 'bg-white text-blue-600' : 'text-white'
              }`}
            >
              2D List
            </button>
          </div>
        </div>
      </div>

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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
          <div className="text-2xl font-bold text-blue-600">
            {structure.blocks?.reduce((sum, b) => sum + b.floors.reduce((s, f) => s + f.rooms.length, 0), 0) || 0}
          </div>
          <div className="text-sm text-gray-600">Total Rooms</div>
        </div>
        <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
          <div className="text-2xl font-bold text-green-600">
            {currentRooms.filter(r => r.is_available && r.available_slots > 0).length}
          </div>
          <div className="text-sm text-gray-600">Available</div>
        </div>
        <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
          <div className="text-2xl font-bold text-red-600">
            {currentRooms.filter(r => r.status === 'booked').length}
          </div>
          <div className="text-sm text-gray-600">Occupied</div>
        </div>
        <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
          <div className="text-2xl font-bold text-gray-600">
            {currentRooms.filter(r => r.status === 'maintenance').length}
          </div>
          <div className="text-sm text-gray-600">Maintenance</div>
        </div>
      </div>

      {/* Block and Floor Navigation */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-700">Block:</span>
            <div className="flex gap-2">
              {structure.blocks?.map((block, idx) => (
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
        </div>
      </div>

      {/* 3D Grid View */}
      {viewMode === '3d' && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <h3 className="text-xl font-bold text-gray-900 mb-4">
            Block {currentBlock?.name} - Floor {currentFloor?.number}
          </h3>
          {currentRooms.length > 0 ? (
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
              {currentRooms.map((room) => (
                <motion.div
                  key={room._id}
                  className={`relative rounded-lg p-2 shadow-md cursor-pointer transition-all duration-200 border-2 ${getStatusColor(room.status)}`}
                  whileHover={{ scale: 1.05, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    const blockName = currentBlock?.name || '';
                    const floorNum = currentFloor?.number || '';
                    handleRoomClick(room, blockName, floorNum);
                  }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  <div className="text-center">
                    <p className="font-bold text-xs mb-1">{room.room_number}</p>
                    <p className="text-xs">{room.occupants_count || 0}/{room.capacity}</p>
                    <p className="text-xs font-semibold">₵{room.price?.semester || 0}</p>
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
                {currentRooms.map((room) => (
                  <motion.tr
                    key={room._id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => {
                      const blockName = currentBlock?.name || '';
                      const floorNum = currentFloor?.number || '';
                      handleRoomClick(room, blockName, floorNum);
                    }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <td className="px-4 py-3 text-sm font-semibold">{room.room_number}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{room.capacity}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {room.occupants_count || 0} / {room.capacity}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">₵{room.price?.semester || 0}</td>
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
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const blockName = currentBlock?.name || '';
                          const floorNum = currentFloor?.number || '';
                          handleRoomClick(room, blockName, floorNum);
                        }}
                        className="px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs"
                      >
                        Edit
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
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
    </div>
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
        floor: room.floor !== undefined && room.floor !== null ? room.floor : '',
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
          <h3 className="text-2xl font-bold text-gray-900">Edit Room {room.room_number}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Room Name/Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="room_number"
              value={formData.room_number}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., A101, Deluxe 1, etc."
            />
            <p className="mt-1 text-xs text-gray-500">Customize your room identifier</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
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
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="good">Good</option>
              <option value="needs_maintenance">Needs Maintenance</option>
              <option value="under_repair">Under Repair</option>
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Block <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="block"
                value={formData.block}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., A, B, Main"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Floor <span className="text-red-500">*</span></label>
              <input
                type="number"
                name="floor"
                value={formData.floor}
                onChange={handleChange}
                min="0"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., 1, 2, 3"
              />
            </div>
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

          <div className="pt-4 space-y-2">
            <p className="text-sm font-semibold text-gray-700">Additional Information:</p>
            <p className="text-sm text-gray-600">Gender: {room.gender}</p>
            <p className="text-sm text-gray-600">Current Occupants: {room.occupants_count || 0} / {formData.capacity}</p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
            >
              Save Changes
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

export default ManagerRooms3DView;

