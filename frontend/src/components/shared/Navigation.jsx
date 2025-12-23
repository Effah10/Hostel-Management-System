import React from 'react';
import { motion } from 'framer-motion';

const Navigation = ({ 
  items, 
  activeItem, 
  onItemClick, 
  orientation = 'vertical',
  className = '' 
}) => {
  const baseClasses = orientation === 'vertical' 
    ? 'space-y-1' 
    : 'flex space-x-1';

  return (
    <nav className={`${baseClasses} ${className}`}>
      {items.map((item) => (
        <motion.button
          key={item.id}
          onClick={() => onItemClick(item.id)}
          className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-200 ${
            activeItem === item.id
              ? 'bg-blue-600 text-white'
              : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
          }`}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {activeItem === item.id && (
            <motion.div
              layoutId="activeIndicator"
              className="absolute left-0 w-1 h-8 bg-green-400 rounded-r-full"
              initial={false}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          )}
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
          </svg>
          <span className="font-medium">{item.name}</span>
          {item.badge && item.badge > 0 && (
            <span className="ml-auto inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-500 rounded-full">
              {item.badge}
            </span>
          )}
        </motion.button>
      ))}
    </nav>
  );
};

export default Navigation;

