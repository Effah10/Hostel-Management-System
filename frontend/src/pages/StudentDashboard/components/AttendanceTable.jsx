import React, { useState } from 'react';
import { motion } from 'framer-motion';

const AttendanceTable = ({ data }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const formatDate = (date) => {
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const navigateDate = (direction) => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + direction);
    setCurrentDate(newDate);
  };

  const getStatusColor = (status) => {
    return status === 'Active' 
      ? 'text-green-600 bg-green-100' 
      : 'text-red-600 bg-red-100';
  };

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="bg-white rounded-2xl shadow-md p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Attendance</h3>
        <div className="flex items-center space-x-2">
          <motion.button
            onClick={() => navigateDate(-1)}
            className="p-1 text-gray-400 hover:text-gray-600"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </motion.button>
          <span className="text-sm font-medium text-gray-700 px-3 py-1 bg-gray-100 rounded-lg">
            {formatDate(currentDate)}
          </span>
          <motion.button
            onClick={() => navigateDate(1)}
            className="p-1 text-gray-400 hover:text-gray-600"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </motion.button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                Room no
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                Check in
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                Checkout
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {data.map((item, index) => (
              <motion.tr
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="hover:bg-gray-50"
              >
                <td className="py-4 px-4 text-sm font-medium text-gray-900">
                  {item.name}
                </td>
                <td className="py-4 px-4 text-sm text-gray-500">
                  {item.roomNo}
                </td>
                <td className="py-4 px-4 text-sm text-gray-500">
                  {item.checkIn}
                </td>
                <td className="py-4 px-4 text-sm text-gray-500">
                  {item.checkout}
                </td>
                <td className="py-4 px-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                    {item.status}
                  </span>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};

export default AttendanceTable;
