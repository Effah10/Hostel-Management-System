import React from 'react';
import { motion } from 'framer-motion';

const DashboardCard = ({ title, value, icon, bgColor, iconColor, onClick }) => {
  return (
    <motion.div
      onClick={onClick}
      className={`${bgColor} rounded-2xl shadow-md p-6 cursor-pointer`}
      whileHover={{ 
        y: -5,
        boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)"
      }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-white text-sm font-medium opacity-90">{title}</p>
          <p className="text-white text-2xl font-bold mt-1">{value}</p>
        </div>
        <motion.div
          className={`${iconColor} p-3 rounded-lg bg-white bg-opacity-20`}
          whileHover={{ rotate: 5 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
          </svg>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default DashboardCard;
