import asyncHandler from 'express-async-handler';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import { sendPasswordResetEmail, sendEmailVerification, sendEmailVerificationCode } from '../utils/emailService.js';

// In-memory store for email verification codes before account creation
// Format: { email: { code: string, expires: number, verified: boolean } }
const emailVerificationStore = new Map();

// Clean up expired codes every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [email, data] of emailVerificationStore.entries()) {
    if (data.expires < now) {
      emailVerificationStore.delete(email);
    }
  }
}, 10 * 60 * 1000);

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @desc    Send email verification code before account creation
// @route   POST /api/auth/send-verification-code
// @access  Public
export const sendVerificationCode = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400);
    throw new Error('Email is required');
  }

  // Check if user already exists
  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error('An account with this email already exists');
  }

  // Generate 6-digit verification code
  const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 10 * 60 * 1000; // 10 minutes

  // Store verification code
  emailVerificationStore.set(email.toLowerCase(), {
    code: verificationCode,
    expires,
    verified: false
  });

  // Send verification email
  try {
    await sendEmailVerificationCode(email, verificationCode);
    
    res.json({
      success: true,
      message: 'Verification code sent to your email'
    });
  } catch (error) {
    // Remove code if email sending failed
    emailVerificationStore.delete(email.toLowerCase());
    
    // In development mode, return the code
    if (process.env.NODE_ENV === 'development' || !process.env.EMAIL_USER) {
      res.json({
        success: true,
        message: 'Email service not configured. Use this code for verification (Development Mode):',
        verificationCode: verificationCode,
        expiresIn: '10 minutes'
      });
    } else {
      throw error;
    }
  }
});

// @desc    Verify email code before account creation
// @route   POST /api/auth/verify-email-code
// @access  Public
export const verifyEmailCode = asyncHandler(async (req, res) => {
  const { email, code } = req.body;

  if (!email || !code) {
    res.status(400);
    throw new Error('Email and verification code are required');
  }

  const emailKey = email.toLowerCase();
  const verificationData = emailVerificationStore.get(emailKey);

  if (!verificationData) {
    res.status(400);
    throw new Error('Verification code not found. Please request a new code.');
  }

  if (verificationData.expires < Date.now()) {
    emailVerificationStore.delete(emailKey);
    res.status(400);
    throw new Error('Verification code has expired. Please request a new code.');
  }

  if (verificationData.code !== code) {
    res.status(400);
    throw new Error('Invalid verification code');
  }

  // Mark as verified
  verificationData.verified = true;
  emailVerificationStore.set(emailKey, verificationData);

  res.json({
    success: true,
    message: 'Email verified successfully'
  });
});

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, contact, emailVerified } = req.body;

  // Check if user exists
  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error('User already exists');
  }

  // Create user
  const userData = {
    name,
    email,
    password,
    role: role || 'student',
    contact
  };

  // For managers, initialize onboarding
  if (role === 'manager') {
    // Check if email was verified before registration
    const emailKey = email.toLowerCase();
    const verificationData = emailVerificationStore.get(emailKey);
    const isEmailVerified = emailVerified === true && verificationData?.verified === true;

    userData.onboarding = {
      completed: false,
      currentStep: isEmailVerified ? 2 : 1, // Skip email verification step if already verified
      steps: {
        emailVerified: isEmailVerified, // Mark as verified if verified before registration
        personalInfoComplete: false,
        hostelInfoComplete: false,
        paymentSetupComplete: false,
        phoneVerified: false
      },
      progress: isEmailVerified ? 20 : 0 // 20% if email verified, 0% otherwise
    };
    userData.approvalStatus = {
      status: 'pending',
      autoApproved: false
    };

    // Mark email as verified if it was verified before registration
    if (isEmailVerified) {
      userData.isEmailVerified = true;
      userData.emailVerifiedAt = new Date();
    }
  }

  const user = await User.create(userData);

  if (user) {
    // For managers, only send email verification if not already verified
    if (role === 'manager' && !user.isEmailVerified) {
      // Generate email verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto
        .createHash('sha256')
        .update(verificationToken)
        .digest('hex');
      
      user.emailVerificationToken = hashedToken;
      user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
      user.onboarding.currentStep = 1; // Email verification step
      await user.save({ validateBeforeSave: false });
      
      // Send verification email
      try {
        await sendEmailVerification(user.email, verificationToken, user.name);
      } catch (emailError) {
        console.error('Failed to send verification email:', emailError);
        // Continue with registration even if email fails
        // The user can request a resend from the onboarding page
      }
    } else if (role === 'manager' && user.isEmailVerified) {
      // Email already verified, clean up verification store
      const emailKey = email.toLowerCase();
      emailVerificationStore.delete(emailKey);
    } else {
      // For students, mark email as verified and update last login
      user.isEmailVerified = true;
      user.emailVerifiedAt = new Date();
      user.last_login = new Date();
      await user.save();
    }

    res.status(201).json({
      success: true,
      message: role === 'manager' 
        ? 'Manager account created successfully. Please check your email to verify your account.'
        : 'User registered successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          contact: user.contact,
          is_active: user.is_active,
          isEmailVerified: user.isEmailVerified,
          onboarding: user.onboarding,
          created_at: user.createdAt
        },
        token: role === 'manager' && !user.isEmailVerified ? null : generateToken(user._id) // Don't return token if email not verified (but should be verified if coming from publish page)
      }
    });
  } else {
    res.status(400);
    throw new Error('Invalid user data');
  }
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Check for user email and include password for comparison
  const user = await User.findOne({ email }).select('+password');
  
  if (!user) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  // Check password
  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  // Ensure user is active (auto-activate if inactive for old accounts)
  if (!user.is_active) {
    user.is_active = true;
  }

  // Update last login
  user.last_login = new Date();
  await user.save();

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        gender: user.gender,
        hostel_id: user.hostel_id,
        room_id: user.room_id,
        contact: user.contact,
        profile_image: user.profile_image,
        shareContact: user.shareContact,
        is_active: user.is_active,
        last_login: user.last_login,
        created_at: user.createdAt,
        updated_at: user.updatedAt
      },
      token: generateToken(user._id)
    }
  });
});

// @desc    Get current user profile
// @route   GET /api/auth/profile
// @access  Private
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id)
    .populate('hostel_id', 'name location contact_info')
    .populate('room_id', 'room_number type price');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        gender: user.gender,
        hostel_id: user.hostel_id,
        room_id: user.room_id,
        contact: user.contact,
        profile_image: user.profile_image,
        shareContact: user.shareContact,
        is_active: user.is_active,
        last_login: user.last_login,
        created_at: user.createdAt,
        updated_at: user.updatedAt
      }
    }
  });
});

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, contact, gender } = req.body;
  const userId = req.user.id;

  const user = await User.findById(userId);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Update fields
  if (name) user.name = name;
  if (contact) {
    user.contact = { ...user.contact, ...contact };
  }
  if (gender) {
    const normalizedGender = gender.trim().toLowerCase();
    if (normalizedGender !== 'male' && normalizedGender !== 'female') {
      res.status(400);
      throw new Error('Gender must be either "male" or "female"');
    }
    user.gender = normalizedGender;
  }

  const updatedUser = await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: {
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        gender: updatedUser.gender,
        contact: updatedUser.contact,
        profile_image: updatedUser.profile_image,
        updated_at: updatedUser.updatedAt
      }
    }
  });
});

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  const user = await User.findById(userId).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Check current password
  const isCurrentPasswordValid = await user.comparePassword(currentPassword);
  if (!isCurrentPasswordValid) {
    res.status(400);
    throw new Error('Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

// @desc    Logout user (client-side token removal)
// @route   POST /api/auth/logout
// @access  Private
export const logout = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Logout successful'
  });
});

// @desc    Refresh token
// @route   POST /api/auth/refresh
// @access  Private
export const refreshToken = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Auto-activate inactive accounts (for old accounts)
  if (!user.is_active) {
    user.is_active = true;
    await user.save();
  }

  res.json({
    success: true,
    data: {
      token: generateToken(user._id)
    }
  });
});

// @desc    Get all users (Admin only)
// @route   GET /api/auth/users
// @access  Private (Admin)
export const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, role, search } = req.query;
  const query = {};

  // Add filters
  if (role) {
    query.role = role;
  }

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    select: '-password'
  };

  const users = await User.paginate(query, options);

  res.json({
    success: true,
    data: users
  });
});

// @desc    Delete user (Admin only)
// @route   DELETE /api/auth/users/:id
// @access  Private (Admin)
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Prevent admin from deleting themselves
  if (user._id.toString() === req.user.id) {
    res.status(400);
    throw new Error('Cannot delete your own account');
  }

  await User.findByIdAndDelete(req.params.id);

  res.json({
    success: true,
    message: 'User deleted successfully'
  });
});

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400);
    throw new Error('Please provide an email address');
  }

  // Find user by email
  const user = await User.findOne({ email });

  // Don't reveal if user exists or not for security
  if (!user) {
    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.'
    });
    return;
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  
  // Hash token and set to resetPasswordToken field
  user.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  
  // Set token expiration (1 hour)
  user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
  
  await user.save({ validateBeforeSave: false });

  // Send password reset email
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password/${resetToken}`;
  
  try {
    await sendPasswordResetEmail(user.email, resetToken, user.name);
    
    // In development mode, also return the reset link for convenience
    const includeResetLink = process.env.NODE_ENV === 'development' || !process.env.EMAIL_USER;
    
    res.json({
      success: true,
      message: includeResetLink
        ? 'Password reset link has been generated. Click the link below to reset your password (Development Mode).'
        : 'Password reset link has been sent to your email address. Please check your inbox.',
      resetUrl: includeResetLink ? resetUrl : undefined,
      resetToken: includeResetLink ? resetToken : undefined
    });
  } catch (emailError) {
    // If email fails, still return the reset link (especially useful in development)
    console.error('Email sending failed:', emailError.message);
    
    // Always include reset link as fallback in development
    const includeResetLink = process.env.NODE_ENV === 'development' || !process.env.EMAIL_USER;
    
    res.json({
      success: true,
      message: includeResetLink 
        ? 'Password reset link generated. Email sending is not configured, so the link is shown below.'
        : 'Password reset link has been generated. Please check your email (if email service is configured).',
      resetUrl: includeResetLink ? resetUrl : undefined,
      resetToken: includeResetLink ? resetToken : undefined
    });
  }
});

// @desc    Reset password
// @route   POST /api/auth/reset-password/:token
// @access  Public
export const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!password) {
    res.status(400);
    throw new Error('Please provide a new password');
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error('Password must be at least 6 characters');
  }

  // Hash the token to compare with stored token
  const hashedToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  // Find user with matching token and token not expired
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() }
  });

  if (!user) {
    res.status(400);
    throw new Error('Invalid or expired reset token');
  }

  // Set new password
  user.password = password;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  
  await user.save();

  res.json({
    success: true,
    message: 'Password has been reset successfully'
  });
});
