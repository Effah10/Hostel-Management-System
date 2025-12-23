import jwt from 'jsonwebtoken';
import asyncHandler from 'express-async-handler';
import User from '../models/User.js';

// Protect routes - verify JWT token
export const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Check for token in Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');

      // Get user from token
      const user = await User.findById(decoded.id);
      if (!user) {
        res.status(401);
        throw new Error('Not authorized, user not found');
      }

      // Auto-activate inactive accounts (for old accounts)
      if (!user.is_active) {
        user.is_active = true;
        await user.save();
      }

      req.user = user;
      next();
    } catch (error) {
      console.error('Token verification error:', error);
      res.status(401);
      throw new Error('Not authorized, token failed');
    }
  }

  if (!token) {
    res.status(401);
    throw new Error('Not authorized, no token');
  }
});

// Grant access to specific roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401);
      throw new Error('Not authorized, user not authenticated');
    }

    if (!roles.includes(req.user.role)) {
      res.status(403);
      throw new Error(`Not authorized, role ${req.user.role} is not allowed to access this resource`);
    }
    next();
  };
};

// Check if user owns the resource or has admin/manager role
export const authorizeResource = (resourceField = 'user_id') => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401);
      throw new Error('Not authorized, user not authenticated');
    }

    // Admin and managers can access all resources
    if (['admin', 'manager'].includes(req.user.role)) {
      return next();
    }

    // For students, check if they own the resource
    const resourceId = req.params.id || req.body[resourceField] || req.query[resourceField];
    
    if (req.user._id.toString() !== resourceId) {
      res.status(403);
      throw new Error('Not authorized, you can only access your own resources');
    }

    next();
  };
};

// Check if user is manager of the hostel
export const authorizeHostelManager = (hostelIdField = 'hostel_id') => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      res.status(401);
      throw new Error('Not authorized, user not authenticated');
    }

    // Admin can access all hostels
    if (req.user.role === 'admin') {
      return next();
    }

    // Get hostel ID from params, body, or query
    const hostelId = req.params.hostelId || 
                    req.params[hostelIdField] || 
                    req.body[hostelIdField] || 
                    req.query[hostelIdField];

    if (!hostelId) {
      res.status(400);
      throw new Error('Hostel ID is required');
    }

    // Check if user is manager of this hostel
    if (req.user.role === 'manager' && req.user.hostel_id?.toString() === hostelId) {
      return next();
    }

    res.status(403);
    throw new Error('Not authorized, you can only manage your assigned hostel');
  });
};

// Optional authentication - doesn't throw error if no token
export const optionalAuth = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
      const user = await User.findById(decoded.id);
      
      if (user && user.is_active) {
        req.user = user;
      }
    } catch (error) {
      // Silently fail for optional auth
      console.log('Optional auth failed:', error.message);
    }
  }

  next();
});

// Rate limiting middleware (basic implementation)
export const rateLimit = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
  const requests = new Map();

  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean old entries
    if (requests.has(ip)) {
      const userRequests = requests.get(ip).filter(time => time > windowStart);
      requests.set(ip, userRequests);
    } else {
      requests.set(ip, []);
    }

    const userRequests = requests.get(ip);

    if (userRequests.length >= maxRequests) {
      res.status(429);
      throw new Error('Too many requests, please try again later');
    }

    userRequests.push(now);
    next();
  };
};
