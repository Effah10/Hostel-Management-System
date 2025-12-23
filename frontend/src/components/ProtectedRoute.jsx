import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, requireRole }) => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  console.log('ProtectedRoute - Token:', token ? 'exists' : 'missing'); // Debug log
  console.log('ProtectedRoute - User:', user ? 'exists' : 'missing'); // Debug log

  // If no token or user data, redirect to login
  if (!token || !user) {
    console.log('ProtectedRoute - Redirecting to login'); // Debug log
    return <Navigate to="/login" replace />;
  }

  // Check role-based access
  if (requireRole) {
    const userData = JSON.parse(user);
    console.log('ProtectedRoute - Required role:', requireRole, 'User role:', userData.role);
    
    if (userData.role !== requireRole) {
      console.log('ProtectedRoute - Insufficient permissions, redirecting to dashboard');
      // Redirect to appropriate dashboard based on user role
      if (userData.role === 'admin') {
        return <Navigate to="/admin/dashboard" replace />;
      } else if (userData.role === 'manager') {
        return <Navigate to="/manager-dashboard" replace />;
      } else if (userData.role === 'student') {
        return <Navigate to="/student-dashboard" replace />;
      } else {
        return <Navigate to="/home" replace />;
      }
    }
  }

  console.log('ProtectedRoute - Allowing access to protected route'); // Debug log
  return children;
};

export default ProtectedRoute;
