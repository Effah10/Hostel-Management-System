import React from 'react';

const RoomLayoutDisplay = ({ generatedRooms }) => {
  if (!generatedRooms || generatedRooms.length === 0) {
    return null;
  }

  // Group rooms by floor
  const roomsByFloor = {};
  generatedRooms.forEach(room => {
    if (!roomsByFloor[room.floor]) {
      roomsByFloor[room.floor] = [];
    }
    roomsByFloor[room.floor].push(room);
  });

  const getStatusColor = (room) => {
    if (room.available_slots === 0) return 'bg-red-100 border-red-300 text-red-800';
    if (room.available_slots < room.capacity) return 'bg-yellow-100 border-yellow-300 text-yellow-800';
    return 'bg-green-100 border-green-300 text-green-800';
  };

  const getStatusIcon = (room) => {
    if (room.available_slots === 0) return '🟥'; // Booked
    if (room.available_slots < room.capacity) return '🟨'; // Partial
    return '🟩'; // Available
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">📐 Room Layout Preview</h3>
        
        {/* Legend */}
        <div className="flex flex-wrap gap-4 text-sm bg-gray-50 p-3 rounded-lg">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🟩</span>
            <span className="text-gray-700">Available</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🟨</span>
            <span className="text-gray-700">Reserved</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🟥</span>
            <span className="text-gray-700">Booked</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-blue-600 font-bold">👨</span>
            <span className="text-gray-700">Male Room</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-pink-600 font-bold">👩</span>
            <span className="text-gray-700">Female Room</span>
          </div>
        </div>
      </div>

      {/* Display by floor */}
      <div className="space-y-6">
        {Object.keys(roomsByFloor).sort((a, b) => parseInt(a) - parseInt(b)).map(floorNum => (
          <div key={floorNum} className="border border-gray-200 rounded-lg p-4">
            <h4 className="text-lg font-semibold text-gray-800 mb-4">
              {parseInt(floorNum) === 0 ? '🏢 Ground Floor' : `📍 ${floorNum}${floorNum === '1' ? 'st' : floorNum === '2' ? 'nd' : floorNum === '3' ? 'rd' : 'th'} Floor`}
            </h4>
            
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {roomsByFloor[floorNum].map((room, index) => (
                <div
                  key={index}
                  className={`${getStatusColor(room)} border-2 rounded-lg p-3 transition-all hover:scale-105 cursor-pointer shadow-sm hover:shadow-md`}
                  title={`${room.room_number} - ${room.gender} - ${room.available_slots}/${room.capacity} bed spaces available`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold">{getStatusIcon(room)}</span>
                    <span className={`text-lg ${room.gender === 'male' ? 'text-blue-600' : 'text-pink-600'}`}>
                      {room.gender === 'male' ? '👨' : '👩'}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-gray-900">{room.room_number}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    {room.available_slots}/{room.capacity} bed spaces
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="mt-6 bg-gray-50 rounded-lg p-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-gray-900">{generatedRooms.length}</div>
            <div className="text-xs text-gray-600">Total Rooms</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-600">
              {generatedRooms.filter(r => r.gender === 'male').length}
            </div>
            <div className="text-xs text-gray-600">Male Rooms</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-pink-600">
              {generatedRooms.filter(r => r.gender === 'female').length}
            </div>
            <div className="text-xs text-gray-600">Female Rooms</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-600">
              {generatedRooms.reduce((sum, r) => sum + r.available_slots, 0)}
            </div>
            <div className="text-xs text-gray-600">Available Bed Space</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoomLayoutDisplay;

