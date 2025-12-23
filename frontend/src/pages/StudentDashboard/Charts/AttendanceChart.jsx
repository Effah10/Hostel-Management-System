import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { motion } from 'framer-motion';

const AttendanceChart = ({ newlyJoined, leftTenants }) => {
  const chartData = newlyJoined.map((item, index) => ({
    month: item.month,
    'Newly joined': item.count,
    'Left': leftTenants[index]?.count || 0
  }));

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="h-64"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="month" 
            stroke="#6b7280"
            fontSize={12}
          />
          <YAxis 
            stroke="#6b7280"
            fontSize={12}
            domain={[0, 30]}
          />
          <Tooltip 
            contentStyle={{
              backgroundColor: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
            }}
          />
          <Legend 
            wrapperStyle={{ fontSize: '14px', paddingTop: '20px' }}
          />
          <Bar 
            dataKey="Newly joined" 
            fill="#10B981" 
            radius={[4, 4, 0, 0]}
            name="Newly joined"
          />
          <Bar 
            dataKey="Left" 
            fill="#8B5CF6" 
            radius={[4, 4, 0, 0]}
            name="Left"
          />
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
};

export default AttendanceChart;
