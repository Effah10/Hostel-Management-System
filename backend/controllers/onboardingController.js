import asyncHandler from 'express-async-handler';
import crypto from 'crypto';
import User from '../models/User.js';
import { sendEmailVerification } from '../utils/emailService.js';
import { sendWhatsAppMessage } from '../utils/whatsapp.js';

// Helper function to calculate onboarding progress
const calculateProgress = (user) => {
  if (!user.onboarding) return 0;
  
  const steps = user.onboarding.steps || {};
  const totalSteps = 5; // email, personal, hostel, payment, phone
  let completedSteps = 0;
  
  if (steps.emailVerified) completedSteps++;
  if (steps.personalInfoComplete) completedSteps++;
  if (steps.hostelInfoComplete) completedSteps++;
  if (steps.paymentSetupComplete) completedSteps++;
  if (steps.phoneVerified) completedSteps++;
  
  return Math.round((completedSteps / totalSteps) * 100);
};

// Helper function to determine current step
const getCurrentStep = (user) => {
  if (!user.onboarding) return 0;
  
  const steps = user.onboarding.steps || {};
  
  if (!steps.emailVerified) return 1;
  if (!steps.personalInfoComplete) return 2;
  if (!steps.hostelInfoComplete) return 3;
  if (!steps.paymentSetupComplete && user.paystack?.usePaystack) return 4;
  if (user.approvalStatus?.status === 'pending') return 5;
  
  return 5; // All complete
};

// @desc    Get onboarding progress
// @route   GET /api/onboarding/progress
// @access  Private (Manager)
export const getOnboardingProgress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (user.role !== 'manager') {
    res.status(403);
    throw new Error('Onboarding is only for managers');
  }
  
  // Check if onboarding is already completed (for existing managers)
  const isExistingManager = user.onboarding?.completed || 
                           (user.hostel_id && user.approvalStatus?.status === 'approved');
  
  if (isExistingManager) {
    return res.json({
      success: true,
      data: {
        completed: true,
        progress: 100,
        currentStep: 5,
        steps: {
          emailVerified: true,
          personalInfoComplete: true,
          hostelInfoComplete: true,
          paymentSetupComplete: true,
          phoneVerified: true
        }
      }
    });
  }
  
  // Ensure email verification status is synced with user's isEmailVerified
  if (user.isEmailVerified && user.onboarding?.steps) {
    user.onboarding.steps.emailVerified = true;
    // If email is verified but onboarding step wasn't updated, update it
    if (user.onboarding.currentStep === 1 && user.isEmailVerified) {
      user.onboarding.currentStep = 2;
    }
    await user.save({ validateBeforeSave: false });
  }
  
  // Calculate progress for new managers
  const progress = calculateProgress(user);
  const currentStep = getCurrentStep(user);
  
  res.json({
    success: true,
    data: {
      completed: user.onboarding?.completed || false,
      progress,
      currentStep,
        steps: {
          emailVerified: user.isEmailVerified || user.onboarding?.steps?.emailVerified || false,
          personalInfoComplete: user.onboarding?.steps?.personalInfoComplete || false,
          hostelInfoComplete: user.onboarding?.steps?.hostelInfoComplete || false,
          paymentSetupComplete: user.onboarding?.steps?.paymentSetupComplete || false,
          phoneVerified: user.onboarding?.steps?.phoneVerified || false
        }
    }
  });
});

// @desc    Verify email
// @route   GET /api/onboarding/verify-email/:token
// @access  Public
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  
  // Hash the token to compare with stored token
  const hashedToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
  
  // Find user with matching token and token not expired
  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() }
  });
  
  if (!user) {
    res.status(400);
    throw new Error('Invalid or expired verification token');
  }
  
  // Mark email as verified
  user.isEmailVerified = true;
  user.emailVerifiedAt = new Date();
  user.emailVerificationToken = null;
  user.emailVerificationExpires = null;
  
  // Update onboarding progress
  if (!user.onboarding) {
    user.onboarding = {
      completed: false,
      currentStep: 1,
      steps: {},
      progress: 0
    };
  }
  
  user.onboarding.steps.emailVerified = true;
  user.onboarding.currentStep = 2; // Move to personal info step
  user.onboarding.progress = calculateProgress(user);
  
  await user.save();
  
  res.json({
    success: true,
    message: 'Email verified successfully',
    data: {
      user: {
        id: user._id,
        email: user.email,
        isEmailVerified: user.isEmailVerified
      }
    }
  });
});

// @desc    Resend verification email
// @route   POST /api/onboarding/resend-verification
// @access  Private (Manager)
export const resendVerificationEmail = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (user.isEmailVerified) {
    res.status(400);
    throw new Error('Email is already verified');
  }
  
  // Generate new verification token
  const verificationToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto
    .createHash('sha256')
    .update(verificationToken)
    .digest('hex');
  
  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  
  await user.save({ validateBeforeSave: false });
  
  // Send verification email
  try {
    await sendEmailVerification(user.email, verificationToken, user.name);
    
    res.json({
      success: true,
      message: 'Verification email sent successfully'
    });
  } catch (error) {
    // Don't clear the token - allow retry
    console.error('Email sending error:', error);
    
    // Check if it's a Gmail credentials error
    const isGmailError = error.message?.includes('BadCredentials') || 
                        error.message?.includes('Invalid login') ||
                        error.message?.includes('535-5.7.8');
    
    if (isGmailError) {
      // In development, return the token so user can verify manually
      const isDevelopment = process.env.NODE_ENV === 'development';
      
      res.status(500).json({
        success: false,
        message: 'Email service is not configured correctly. Please check your Gmail app password settings.',
        error: 'Gmail authentication failed. Please verify your EMAIL_USER and EMAIL_APP_PASSWORD in .env file.',
        ...(isDevelopment && verificationToken && {
          verificationLink: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email/${verificationToken}`,
          note: 'Development mode: You can use this link to verify your email manually'
        })
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send verification email. Please try again later.',
        error: error.message
      });
    }
  }
});

// @desc    Update personal information
// @route   PUT /api/onboarding/personal-info
// @access  Private (Manager)
export const updatePersonalInfo = asyncHandler(async (req, res) => {
  const { nationalIdType, nationalIdNumber, dateOfBirth, gender } = req.body;
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (user.role !== 'manager') {
    res.status(403);
    throw new Error('This endpoint is only for managers');
  }
  
  // Update personal info
  if (nationalIdType) user.personalInfo.nationalIdType = nationalIdType;
  if (nationalIdNumber) user.personalInfo.nationalIdNumber = nationalIdNumber;
  if (dateOfBirth) user.personalInfo.dateOfBirth = dateOfBirth;
  if (gender) user.gender = gender;
  
  // Check if all required fields are filled
  const isComplete = !!(user.personalInfo.nationalIdType &&
                    user.personalInfo.nationalIdNumber &&
                    user.personalInfo.dateOfBirth &&
                    user.gender);
  
  // Update onboarding progress
  if (!user.onboarding) {
    user.onboarding = {
      completed: false,
      currentStep: 2,
      steps: { emailVerified: user.isEmailVerified },
      progress: 0
    };
  }
  
  user.onboarding.steps.personalInfoComplete = isComplete;
  if (isComplete) {
    user.onboarding.currentStep = 3; // Move to hostel info step
  }
  user.onboarding.progress = calculateProgress(user);
  
  await user.save();
  
  res.json({
    success: true,
    message: 'Personal information updated successfully',
    data: {
      personalInfo: user.personalInfo,
      onboarding: {
        progress: user.onboarding.progress,
        currentStep: user.onboarding.currentStep
      }
    }
  });
});

// @desc    Mark hostel info as complete
// @route   POST /api/onboarding/complete-hostel-info
// @access  Private (Manager)
export const completeHostelInfo = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (user.role !== 'manager') {
    res.status(403);
    throw new Error('This endpoint is only for managers');
  }
  
  // Check if user has at least one hostel
  const Hostel = (await import('../models/Hostel.js')).default;
  const hostels = await Hostel.find({ manager_id: user._id });
  
  if (hostels.length === 0) {
    res.status(400);
    throw new Error('Please add at least one hostel before completing this step');
  }
  
  // Update onboarding progress
  if (!user.onboarding) {
    user.onboarding = {
      completed: false,
      currentStep: 3,
      steps: {},
      progress: 0
    };
  }
  
  user.onboarding.steps.hostelInfoComplete = true;
  
  // Determine next step
  if (user.paystack?.usePaystack && !user.onboarding.steps.paymentSetupComplete) {
    user.onboarding.currentStep = 4; // Payment setup
  } else {
    user.onboarding.currentStep = 5; // Approval step
    // Try auto-approval when hostel info is complete and payment not required
    await autoApproveIfReady(user);
  }
  
  user.onboarding.progress = calculateProgress(user);
  
  await user.save();
  
  res.json({
    success: true,
    message: 'Hostel information marked as complete',
    data: {
      onboarding: {
        progress: user.onboarding.progress,
        currentStep: user.onboarding.currentStep
      }
    }
  });
});

// @desc    Mark payment setup as complete
// @route   POST /api/onboarding/complete-payment-setup
// @access  Private (Manager)
export const completePaymentSetup = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (user.role !== 'manager') {
    res.status(403);
    throw new Error('This endpoint is only for managers');
  }
  
  // Update onboarding progress
  if (!user.onboarding) {
    user.onboarding = {
      completed: false,
      currentStep: 4,
      steps: {},
      progress: 0
    };
  }
  
  // If using Paystack, verify subaccount is set
  if (user.paystack?.usePaystack) {
    if (!user.paystack.subaccountCode) {
      res.status(400);
      throw new Error('Paystack subaccount must be configured');
    }
    user.onboarding.steps.paymentSetupComplete = true;
  } else {
    // If not using Paystack, mark as complete (manual payment setup)
    user.onboarding.steps.paymentSetupComplete = true;
  }
  
  user.onboarding.currentStep = 5; // Move to approval step
  user.onboarding.progress = calculateProgress(user);
  
  // Try auto-approval when payment setup is complete
  await autoApproveIfReady(user);
  
  await user.save();
  
  res.json({
    success: true,
    message: 'Payment setup marked as complete',
    data: {
      onboarding: {
        progress: user.onboarding.progress,
        currentStep: user.onboarding.currentStep
      },
      approvalStatus: user.approvalStatus
    }
  });
});

// Helper function to auto-approve if all conditions are met
const autoApproveIfReady = async (user) => {
  // Check if all onboarding steps are complete (excluding documents)
  const steps = user.onboarding?.steps || {};
  const allStepsComplete = steps.emailVerified &&
                          steps.personalInfoComplete &&
                          steps.hostelInfoComplete;
  
  // Auto-approve if all conditions are met
  if (allStepsComplete && user.approvalStatus?.status === 'pending') {
    user.approvalStatus.status = 'auto_approved';
    user.approvalStatus.autoApproved = true;
    user.approvalStatus.autoApprovedAt = new Date();
    user.onboarding.completed = true;
    user.onboarding.progress = 100;
    user.is_active = true; // Activate account
    
    // TODO: Send approval email to manager
    console.log(`✅ Manager ${user.email} auto-approved`);
  }
};

// @desc    Send phone OTP
// @route   POST /api/onboarding/send-phone-otp
// @access  Private (Manager)
export const sendPhoneOTP = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (!phone) {
    res.status(400);
    throw new Error('Phone number is required');
  }
  
  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  
  // Save OTP to user
  user.personalInfo.phoneVerificationCode = otp;
  user.personalInfo.phoneVerificationExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  user.contact.phone = phone;
  
  await user.save({ validateBeforeSave: false });
  
  // Send OTP via WhatsApp only - no dev mode fallback
  let messageSent = false;
  let sendError = null;
  
  try {
    const otpMessage = `Your HostelHub verification code is: ${otp}. This code will expire in 10 minutes.`;
    const whatsappResult = await sendWhatsAppMessage(phone, otpMessage);
    
    if (whatsappResult.success) {
      messageSent = true;
      console.log(`✅ OTP sent via WhatsApp to ${phone}`);
    } else {
      sendError = whatsappResult.message || 'Failed to send WhatsApp message';
      console.error(`❌ WhatsApp send failed: ${sendError}`);
    }
  } catch (error) {
    // WhatsApp not configured or error occurred
    sendError = error.message;
    console.error(`❌ Error sending WhatsApp message: ${error.message}`);
  }
  
  // If WhatsApp failed, return error - no OTP shown to user
  if (!messageSent) {
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP to your phone number. Please check your phone number and try again, or contact support if the issue persists.',
      error: sendError || 'WhatsApp service not configured'
    });
    return;
  }
  
  // Success - OTP sent via WhatsApp
  res.json({
    success: true,
    message: 'OTP sent to your phone number via WhatsApp',
    data: {
      expiresIn: 10 // minutes
    }
  });
});

// @desc    Verify phone OTP
// @route   POST /api/onboarding/verify-phone-otp
// @access  Private (Manager)
export const verifyPhoneOTP = asyncHandler(async (req, res) => {
  const { otp } = req.body;
  const user = await User.findById(req.user.id);
  
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  
  if (!otp) {
    res.status(400);
    throw new Error('OTP is required');
  }
  
  // Check if OTP exists and is not expired
  if (!user.personalInfo.phoneVerificationCode) {
    res.status(400);
    throw new Error('No OTP found. Please request a new OTP.');
  }
  
  if (user.personalInfo.phoneVerificationExpires < Date.now()) {
    res.status(400);
    throw new Error('OTP has expired. Please request a new OTP.');
  }
  
  // Verify OTP
  if (user.personalInfo.phoneVerificationCode !== otp) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again.');
  }
  
  // Mark phone as verified
  user.personalInfo.phoneVerified = true;
  user.personalInfo.phoneVerificationCode = null;
  user.personalInfo.phoneVerificationExpires = null;
  
  // Update onboarding progress
  if (!user.onboarding) {
    user.onboarding = {
      completed: false,
      currentStep: 2,
      steps: {},
      progress: 0
    };
  }
  
  user.onboarding.steps.phoneVerified = true;
  user.onboarding.progress = calculateProgress(user);
  
  await user.save();
  
  res.json({
    success: true,
    message: 'Phone number verified successfully',
    data: {
      phoneVerified: true,
      onboarding: {
        progress: user.onboarding.progress,
        currentStep: user.onboarding.currentStep
      }
    }
  });
});

// @desc    Get pending manager approvals (Admin only)
// @route   GET /api/onboarding/pending-approvals
// @access  Private (Admin)
export const getPendingApprovals = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can access this endpoint');
  }

  const pendingManagers = await User.find({
    role: 'manager',
    'approvalStatus.status': { $in: ['pending', 'auto_approved'] }
  })
    .select('-password')
    .populate('hostel_id', 'name location')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: pendingManagers
  });
});

// @desc    Approve manager (Admin only)
// @route   PATCH /api/onboarding/:userId/approve
// @access  Private (Admin)
export const approveManager = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can approve managers');
  }

  const { userId } = req.params;
  const { rejectionReason } = req.body; // Not used for approval, but kept for consistency

  const manager = await User.findById(userId);

  if (!manager) {
    res.status(404);
    throw new Error('Manager not found');
  }

  if (manager.role !== 'manager') {
    res.status(400);
    throw new Error('User is not a manager');
  }

  // Approve manager
  manager.approvalStatus.status = 'approved';
  manager.approvalStatus.approvedBy = req.user.id;
  manager.approvalStatus.approvedAt = new Date();
  manager.onboarding.completed = true;
  manager.onboarding.progress = 100;
  manager.is_active = true;

  await manager.save();

  // TODO: Send approval email to manager

  res.json({
    success: true,
    message: 'Manager approved successfully',
    data: {
      manager: {
        id: manager._id,
        name: manager.name,
        email: manager.email,
        approvalStatus: manager.approvalStatus
      }
    }
  });
});

// @desc    Reject manager (Admin only)
// @route   PATCH /api/onboarding/:userId/reject
// @access  Private (Admin)
export const rejectManager = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Only admins can reject managers');
  }

  const { userId } = req.params;
  const { rejectionReason } = req.body;

  if (!rejectionReason || rejectionReason.trim().length === 0) {
    res.status(400);
    throw new Error('Rejection reason is required');
  }

  const manager = await User.findById(userId);

  if (!manager) {
    res.status(404);
    throw new Error('Manager not found');
  }

  if (manager.role !== 'manager') {
    res.status(400);
    throw new Error('User is not a manager');
  }

  // Reject manager
  manager.approvalStatus.status = 'rejected';
  manager.approvalStatus.rejectionReason = rejectionReason;
  manager.is_active = false; // Deactivate account

  await manager.save();

  // TODO: Send rejection email to manager

  res.json({
    success: true,
    message: 'Manager rejected successfully',
    data: {
      manager: {
        id: manager._id,
        name: manager.name,
        email: manager.email,
        approvalStatus: manager.approvalStatus
      }
    }
  });
});

export {
  calculateProgress,
  getCurrentStep,
  autoApproveIfReady
};

