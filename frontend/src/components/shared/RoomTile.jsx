import React from 'react';
import { motion } from 'framer-motion';

const RoomTile = ({ room, onClick, showDetails = true }) => {
  // Determine tile color based on status
  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return 'bg-green-300 hover:bg-green-400 border-green-500';
      case 'booked':
        return 'bg-red-300 hover:bg-red-400 border-red-500';
      case 'maintenance':
        return 'bg-yellow-300 hover:bg-yellow-400 border-yellow-500';
      case 'partially_booked':
        return 'bg-blue-300 hover:bg-blue-400 border-blue-500';
      default:
        return 'bg-gray-300 hover:bg-gray-400 border-gray-500';
    }
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case 'available':
        return '✓';
      case 'booked':
        return '✕';
      case 'maintenance':
        return '🔧';
      case 'partially_booked':
        return '📅';
      default:
        return '?';
    }
  };

  const colorClass = getStatusColor(room.status);

  return (
    <motion.div
      className={`rounded-xl p-3 shadow-md border-2 cursor-pointer transition-all duration-200 ${colorClass}`}
      whileHover={{ scale: 1.05, y: -5 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
    >
      <div className="text-center">
        {/* Room Number */}
        <p className="font-bold text-sm text-gray-800 mb-1">
          {room.room_number || 'N/A'}
        </p>

        {/* Status Icon */}
        <div className="text-xl mb-2">
          {getStatusIcon(room.status)}
        </div>

        {/* Details (if showDetails is true) */}
        {showDetails && (
          <div className="space-y-1">
            {/* Capacity */}
            <p className="text-xs text-gray-700 font-medium">
              {room.capacity || 'N/A'}-in-a-room
            </p>

            {/* Occupancy */}
            {room.occupants_count !== undefined && (
              <p className="text-xs text-gray-600">
                {room.occupants_count}/{room.capacity || 'N/A'}
              </p>
            )}

            {/* Available Bed Space */}
            {room.available_slots !== undefined && room.available_slots > 0 && (
              <p className="text-xs text-green-700 font-semibold">
                {room.available_slots} bed {room.available_slots === 1 ? 'space' : 'spaces'}
              </p>
            )}
          </div>
        )}
      </div>

    </motion.div>
  );
};

export default RoomTile;

