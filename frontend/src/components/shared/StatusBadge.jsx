import React from 'react';

const StatusBadge = ({ status, variant = 'default' }) => {
  const getStatusConfig = (status, variant) => {
    const configs = {
      // Default status colors
      active: { bg: 'bg-green-100', text: 'text-green-800', label: 'Active' },
      inactive: { bg: 'bg-red-100', text: 'text-red-800', label: 'Inactive' },
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pending' },
      completed: { bg: 'bg-green-100', text: 'text-green-800', label: 'Completed' },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', label: 'Cancelled' },
      approved: { bg: 'bg-green-100', text: 'text-green-800', label: 'Approved' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rejected' },
      
      // Room status
      available: { bg: 'bg-green-100', text: 'text-green-800', label: 'Available' },
      occupied: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Occupied' },
      maintenance: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Maintenance' },
      
      // Issue status
      open: { bg: 'bg-red-100', text: 'text-red-800', label: 'Open' },
      in_progress: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'In Progress' },
      closed: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Closed' },
      
      // Payment status
      paid: { bg: 'bg-green-100', text: 'text-green-800', label: 'Paid' },
      unpaid: { bg: 'bg-red-100', text: 'text-red-800', label: 'Unpaid' },
      overdue: { bg: 'bg-red-100', text: 'text-red-800', label: 'Overdue' }
    };

    return configs[status] || { bg: 'bg-gray-100', text: 'text-gray-800', label: status };
  };

  const config = getStatusConfig(status, variant);

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
};

export default StatusBadge;

