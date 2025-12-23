import React, { useState } from 'react';

const RoomGeneration = ({ onRoomConfig }) => {
  const [showRoomGen, setShowRoomGen] = useState(false);
  const [roomConfig, setRoomConfig] = useState({
    autoGenerate: false,
    totalRooms: 50,
    numFloors: 3,
    maleRooms: 25,
    femaleRooms: 25,
    floorConfigurations: [
      { floor: 0, capacityPerRoom: 4 },
      { floor: 1, capacityPerRoom: 2 },
      { floor: 2, capacityPerRoom: 1 }
    ]
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setRoomConfig(prev => ({
      ...prev,
      [name]: parseInt(value) || value
    }));
  };

  const handleFloorCapacityChange = (floorIndex, value) => {
    const newConfigs = [...roomConfig.floorConfigurations];
    newConfigs[floorIndex].capacityPerRoom = parseInt(value);
    setRoomConfig(prev => ({
      ...prev,
      floorConfigurations: newConfigs
    }));
  };

  const handleAutoGenerate = () => {
    // Calculate and distribute rooms across floors
    const configs = [];
    for (let i = 0; i < roomConfig.numFloors; i++) {
      configs.push({
        floor: i,
        capacityPerRoom: i === 0 ? 4 : i === 1 ? 2 : 1 // Default: Ground=4, 1st=2, others=1
      });
    }
    setRoomConfig(prev => ({
      ...prev,
      floorConfigurations: configs
    }));
  };

  React.useEffect(() => {
    if (roomConfig.numFloors !== roomConfig.floorConfigurations.length) {
      handleAutoGenerate();
    }
  }, [roomConfig.numFloors]);

  // Pass config to parent whenever it changes
  React.useEffect(() => {
    if (showRoomGen && roomConfig && onRoomConfig) {
      onRoomConfig(roomConfig);
    }
  }, [showRoomGen, roomConfig, onRoomConfig]);

  return (
    <div className="mb-8">
      {/* Toggle Section */}
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-6 border border-purple-200 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">🚀 Auto-Generate Rooms</h3>
            <p className="text-sm text-gray-600">
              Generate hundreds of rooms at once with intelligent room allocation
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={showRoomGen}
              onChange={(e) => setShowRoomGen(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-purple-600"></div>
            <span className="ml-3 text-sm font-medium text-gray-700">
              {showRoomGen ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>
      </div>

      {/* Room Generation Form */}
      {showRoomGen && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 space-y-6">
          {/* Basic Configuration */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Total Rooms <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="totalRooms"
                value={roomConfig.totalRooms}
                onChange={handleChange}
                min="1"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Number of Floors <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="numFloors"
                value={roomConfig.numFloors}
                onChange={handleChange}
                min="1"
                max="10"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Gender Allocation */}
          <div className="bg-gradient-to-r from-blue-50 to-pink-50 rounded-lg p-4 border border-gray-200">
            <h4 className="text-md font-bold text-gray-900 mb-4">Gender Allocation</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  👨 Male Rooms
                </label>
                <input
                  type="number"
                  name="maleRooms"
                  value={roomConfig.maleRooms}
                  onChange={handleChange}
                  min="0"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  👩 Female Rooms
                </label>
                <input
                  type="number"
                  name="femaleRooms"
                  value={roomConfig.femaleRooms}
                  onChange={handleChange}
                  min="0"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500"
                />
              </div>
            </div>
          </div>

          {/* Floor Configuration */}
          <div className="border border-gray-200 rounded-lg p-4">
            <h4 className="text-md font-bold text-gray-900 mb-4">Floor Configuration</h4>
            <div className="space-y-3">
              {roomConfig.floorConfigurations.map((floorConfig, index) => (
                <div key={index} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                  <div className="w-24">
                    <span className="text-sm font-medium text-gray-700">
                      {index === 0 ? 'Ground Floor' : `${index}st Floor`}
                    </span>
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-gray-600 mb-1">Occupancy per room</label>
                    <select
                      value={floorConfig.capacityPerRoom}
                      onChange={(e) => handleFloorCapacityChange(index, e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="1">1 person (Single)</option>
                      <option value="2">2 people (Double)</option>
                      <option value="3">3 people (Triple)</option>
                      <option value="4">4 people (Quad)</option>
                      <option value="5">5+ people (Dormitory)</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-green-600 font-bold">📊 Summary:</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Total: </span>
                <span className="font-bold text-gray-900">{roomConfig.totalRooms}</span>
              </div>
              <div>
                <span className="text-blue-600">Male: </span>
                <span className="font-bold text-blue-700">{roomConfig.maleRooms}</span>
              </div>
              <div>
                <span className="text-pink-600">Female: </span>
                <span className="font-bold text-pink-700">{roomConfig.femaleRooms}</span>
              </div>
              <div>
                <span className="text-gray-600">Floors: </span>
                <span className="font-bold text-gray-900">{roomConfig.numFloors}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden field to pass config */}
    </div>
  );
};

export default RoomGeneration;

