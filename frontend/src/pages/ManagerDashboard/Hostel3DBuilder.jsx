import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';

const Hostel3DBuilder = ({ onSuccess, onCancel }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    location: {
      address: '',
      city: 'Accra',
      state: 'Ghana'
    },
    associated_school: '',
    price_per_room: {
      semester: 500,
      yearly: 6000,
      currency: 'GHS'
    },
    contact_info: {
      phone: '',
      email: ''
    },
    amenities: [],
    images: [],
    rules: ['']
  });

  const [blocks, setBlocks] = useState([
    {
      name: 'A',
      floors: [
        { number: 1, roomsCount: 20, capacity: 2, gender: 'male' },
        { number: 2, roomsCount: 20, capacity: 2, gender: 'male' }
      ]
    }
  ]);

  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [imageUrls, setImageUrls] = useState(['']);

  const AMENITIES_LIST = [
    { id: 'wifi', name: 'WiFi', icon: '📶' },
    { id: 'kitchen', name: 'Kitchen', icon: '🍳' },
    { id: 'ac', name: 'Air Conditioning', icon: '❄️' },
    { id: 'laundry', name: 'Laundry', icon: '🧺' },
    { id: 'security', name: '24/7 Security', icon: '🔒' },
    { id: 'parking', name: 'Parking', icon: '🚗' },
    { id: 'gym', name: 'Gym', icon: '💪' },
    { id: 'study', name: 'Study Room', icon: '📚' }
  ];

  const GHANA_CITIES = ['Accra', 'Kumasi', 'Tamale', 'Takoradi', 'Cape Coast', 'Tema'];

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      const parts = name.split('.');
      if (parts.length === 2) {
        const [parent, child] = parts;
        setFormData(prev => ({
          ...prev,
          [parent]: { ...prev[parent], [child]: value }
        }));
      } else if (parts.length === 3) {
        const [parent, child, grandchild] = parts;
        setFormData(prev => ({
          ...prev,
          [parent]: {
            ...prev[parent],
            [child]: { ...prev[parent][child], [grandchild]: value }
          }
        }));
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const addBlock = () => {
    const nextBlockLetter = String.fromCharCode(65 + blocks.length);
    setBlocks([...blocks, {
      name: nextBlockLetter,
      floors: [{ number: 1, roomsCount: 20, capacity: 2, gender: 'mixed' }]
    }]);
  };

  const removeBlock = (index) => {
    if (blocks.length > 1) {
      setBlocks(blocks.filter((_, i) => i !== index));
    }
  };

  const addFloor = (blockIndex) => {
    const newBlocks = [...blocks];
    const block = newBlocks[blockIndex];
    const nextFloor = Math.max(...block.floors.map(f => f.number), 0) + 1;
    block.floors.push({
      number: nextFloor,
      roomsCount: 20,
      capacity: 2,
      gender: 'mixed'
    });
    setBlocks(newBlocks);
  };

  const removeFloor = (blockIndex, floorIndex) => {
    const newBlocks = [...blocks];
    if (newBlocks[blockIndex].floors.length > 1) {
      newBlocks[blockIndex].floors = newBlocks[blockIndex].floors.filter((_, i) => i !== floorIndex);
      setBlocks(newBlocks);
    }
  };

  const updateFloorConfig = (blockIndex, floorIndex, field, value) => {
    const newBlocks = [...blocks];
    newBlocks[blockIndex].floors[floorIndex][field] = value;
    setBlocks(newBlocks);
  };

  const calculateTotalRooms = () => {
    return blocks.reduce((total, block) => {
      return total + block.floors.reduce((sum, floor) => sum + floor.roomsCount, 0);
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Prepare submission data
      const images = imageUrls
        .filter(url => url.trim() !== '')
        .map((url, i) => ({
          url,
          alt_text: `${formData.name} - Image ${i + 1}`,
          is_primary: i === 0
        }));

      const amenities = selectedAmenities.map(a => ({
        name: a.name,
        icon: a.icon,
        description: `${a.name} available`
      }));

      const rules = formData.rules.filter(r => r.trim() !== '');

      const hostelData = {
        ...formData,
        location: {
          ...formData.location
        },
        price_per_room: {
          semester: parseFloat(formData.price_per_room.semester) || 0,
          yearly: parseFloat(formData.price_per_room.yearly) || 0,
          currency: formData.price_per_room.currency || 'GHS'
        },
        contact_info: {
          phone: formData.contact_info.phone,
          email: formData.contact_info.email
        },
        amenities,
        images,
        rules,
        structure: { blocks }
      };

      const response = await api.post('/hostels/with-structure', hostelData);

      if (response.data.success) {
        setSuccess(true);
        setTimeout(() => {
          if (onSuccess) {
            onSuccess(response.data.data.hostel);
          }
        }, 2000);
      }
    } catch (err) {
      console.error('Error creating hostel:', err);
      setError(err.response?.data?.message || 'Failed to create hostel with structure');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-bold">🏗️ 3D Hostel Builder</h2>
              <p className="text-blue-100 mt-2">Create your hostel with blocks and floors</p>
            </div>
            {onCancel && (
              <button
                onClick={onCancel}
                className="text-white hover:bg-white hover:bg-opacity-20 rounded-full p-2"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="h-6 w-6 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <p className="text-red-800">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="h-6 w-6 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-green-800 font-bold">Hostel created successfully!</p>
                  <p className="text-green-700 text-sm">Generated {calculateTotalRooms()} rooms across {blocks.length} block(s)</p>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Hostel Name</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., University Heights"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">City</label>
                  <select
                    name="location.city"
                    value={formData.location.city}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {GHANA_CITIES.map(city => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    required
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Brief description..."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Address</label>
                  <input
                    type="text"
                    name="location.address"
                    value={formData.location.address}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., 123 University Avenue"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">State/Region</label>
                  <input
                    type="text"
                    name="location.state"
                    value={formData.location.state}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Ghana"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Semester Price (GHS)</label>
                  <input
                    type="number"
                    name="price_per_room.semester"
                    value={formData.price_per_room.semester}
                    onChange={handleChange}
                    required
                    min="0"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Yearly Price (GHS)</label>
                  <input
                    type="number"
                    name="price_per_room.yearly"
                    value={formData.price_per_room.yearly}
                    onChange={handleChange}
                    required
                    min="0"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Contact Phone</label>
                  <input
                    type="tel"
                    name="contact_info.phone"
                    value={formData.contact_info.phone}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., 0241234567"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Contact Email</label>
                  <input
                    type="email"
                    name="contact_info.email"
                    value={formData.contact_info.email}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., manager@example.com"
                  />
                </div>
              </div>
            </div>

            {/* Block Configuration */}
            <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg p-6 border border-purple-200">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-900">🏢 Block Configuration</h3>
                <button
                  type="button"
                  onClick={addBlock}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-medium flex items-center gap-2"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Block
                </button>
              </div>

              {blocks.map((block, blockIndex) => (
                <div key={blockIndex} className="mb-6 bg-white rounded-lg border-2 border-gray-200 p-4">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                      <h4 className="text-lg font-bold text-gray-900">Block {block.name}</h4>
                      {blocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBlock(blockIndex)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => addFloor(blockIndex)}
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center gap-1"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Floor
                    </button>
                  </div>

                  <div className="space-y-3">
                    {block.floors.map((floor, floorIndex) => (
                      <div key={floorIndex} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex justify-between items-center mb-3">
                          <span className="font-semibold text-gray-800">Floor {floor.number}</span>
                          {block.floors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeFloor(blockIndex, floorIndex)}
                              className="text-red-600 hover:text-red-800 text-sm"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Rooms Count</label>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={floor.roomsCount}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'roomsCount', parseInt(e.target.value))}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Capacity per Room</label>
                            <select
                              value={floor.capacity}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'capacity', parseInt(e.target.value))}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="1">1 person</option>
                              <option value="2">2 persons</option>
                              <option value="3">3 persons</option>
                              <option value="4">4 persons</option>
                              <option value="5">5+ persons</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Gender</label>
                            <select
                              value={floor.gender}
                              onChange={(e) => updateFloorConfig(blockIndex, floorIndex, 'gender', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                              <option value="mixed">Mixed</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="bg-green-50 rounded-lg p-6 border-2 border-green-300">
              <div className="flex items-center gap-3 mb-4">
                <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <h3 className="text-xl font-bold text-gray-900">Quick Summary</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-green-600">{blocks.length}</div>
                  <div className="text-sm text-gray-600">Blocks</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-blue-600">{blocks.reduce((sum, b) => sum + b.floors.length, 0)}</div>
                  <div className="text-sm text-gray-600">Total Floors</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-purple-600">{calculateTotalRooms()}</div>
                  <div className="text-sm text-gray-600">Total Rooms</div>
                </div>
                <div className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="text-3xl font-bold text-orange-600">GHS {formData.price_per_room.semester}</div>
                  <div className="text-sm text-gray-600">Per Semester</div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <button
                type="submit"
                disabled={loading || success}
                className="flex-1 px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-bold text-lg transition-all shadow-xl hover:shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Creating Hostel...' : success ? '✓ Hostel Created!' : '🚀 Create Hostel & Rooms'}
              </button>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={loading}
                  className="px-8 py-4 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Hostel3DBuilder;

