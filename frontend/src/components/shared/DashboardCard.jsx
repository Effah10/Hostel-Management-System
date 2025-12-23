import React from 'react';
import { motion } from 'framer-motion';

const DashboardCard = ({ 
  title, 
  value, 
  icon, 
  color = 'blue',
  onClick = null,
  loading = false,
  className = ''
}) => {
  const colorConfigs = {
    blue: {
      bg: 'bg-blue-100',
      icon: 'text-blue-600',
      gradient: 'from-blue-500 to-blue-600'
    },
    green: {
      bg: 'bg-green-100',
      icon: 'text-green-600',
      gradient: 'from-green-500 to-green-600'
    },
    purple: {
      bg: 'bg-purple-100',
      icon: 'text-purple-600',
      gradient: 'from-purple-500 to-purple-600'
    },
    yellow: {
      bg: 'bg-yellow-100',
      icon: 'text-yellow-600',
      gradient: 'from-yellow-500 to-yellow-600'
    },
    red: {
      bg: 'bg-red-100',
      icon: 'text-red-600',
      gradient: 'from-red-500 to-red-600'
    },
    orange: {
      bg: 'bg-orange-100',
      icon: 'text-orange-600',
      gradient: 'from-orange-500 to-orange-600'
    }
  };

  const config = colorConfigs[color] || colorConfigs.blue;

  const CardContent = () => (
    <div className={`${config.bg} rounded-2xl shadow-md p-6 ${onClick ? 'cursor-pointer' : ''} ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-white text-sm font-medium opacity-90">{title}</p>
          {loading ? (
            <div className="h-8 w-16 bg-white bg-opacity-20 rounded mt-1 animate-pulse"></div>
          ) : (
            <p className="text-white text-2xl font-bold mt-1">{value}</p>
          )}
        </div>
        <motion.div
          className={`${config.icon} p-3 rounded-lg bg-white bg-opacity-20`}
          whileHover={onClick ? { rotate: 5 } : {}}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
          </svg>
        </motion.div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <motion.div
        onClick={onClick}
        whileHover={{ 
          y: -5,
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)"
        }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        <CardContent />
      </motion.div>
    );
  }

  return <CardContent />;
};

export default DashboardCard;

