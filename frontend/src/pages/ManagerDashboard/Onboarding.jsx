import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import { getBackendUrl } from '../../api/axiosConfig';

const Onboarding = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const userData = localStorage.getItem('user');
        if (userData) {
          setUser(JSON.parse(userData));
        }

        const response = await api.get('/onboarding/progress');
        if (response.data.success) {
          const data = response.data.data;
          setProgress(data);
          setCurrentStep(data.currentStep);
          
          // If onboarding is completed, redirect to dashboard
          if (data.completed) {
            navigate('/manager-dashboard');
            return;
          }
        }
      } catch (error) {
        console.error('Error fetching onboarding progress:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [navigate]);

  const steps = [
    { id: 1, name: 'Email Verification', icon: '📧', description: 'Verify your email address' },
    { id: 2, name: 'Personal Information', icon: '👤', description: 'Complete your profile' },
    { id: 3, name: 'Hostel Information', icon: '🏠', description: 'Add your hostel details' },
    { id: 4, name: 'Payment Setup', icon: '💳', description: 'Configure payment method' },
    { id: 5, name: 'Final Approval', icon: '✅', description: 'Awaiting approval' }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!progress) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Unable to load onboarding progress</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome to HostelHub!</h1>
          <p className="text-gray-600">Complete the steps below to start managing your hostel</p>
          
          {/* Progress Bar */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Onboarding Progress</span>
              <span className="text-sm font-bold text-blue-600">{progress.progress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-gradient-to-r from-blue-600 to-purple-600 h-3 rounded-full transition-all duration-500"
                style={{ width: `${progress.progress}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-4">
          {steps.map((step, index) => {
            const isCompleted = progress.steps[step.id === 1 ? 'emailVerified' :
                                              step.id === 2 ? 'personalInfoComplete' :
                                              step.id === 3 ? 'hostelInfoComplete' :
                                              step.id === 4 ? 'paymentSetupComplete' : false];
            const isCurrent = currentStep === step.id;
            const isLocked = currentStep < step.id;

            return (
              <div
                key={step.id}
                className={`bg-white rounded-xl shadow-lg p-6 border-2 ${
                  isCurrent ? 'border-blue-500' : isCompleted ? 'border-green-500' : 'border-gray-200'
                }`}
              >
                <div className="flex items-start">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-2xl ${
                    isCompleted ? 'bg-green-100' : isCurrent ? 'bg-blue-100' : 'bg-gray-100'
                  }`}>
                    {isCompleted ? '✅' : step.icon}
                  </div>
                  <div className="ml-4 flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className={`text-lg font-semibold ${
                          isCompleted ? 'text-green-700' : isCurrent ? 'text-blue-700' : 'text-gray-700'
                        }`}>
                          Step {step.id}: {step.name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">{step.description}</p>
                      </div>
                      {isCompleted && (
                        <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                          Completed
                        </span>
                      )}
                      {isCurrent && !isCompleted && (
                        <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                          In Progress
                        </span>
                      )}
                      {isLocked && (
                        <span className="px-3 py-1 bg-gray-100 text-gray-500 rounded-full text-sm font-medium">
                          Locked
                        </span>
                      )}
                    </div>

                    {/* Step Content */}
                    {isCurrent && !isCompleted && (
                      <div className="mt-4">
                        {step.id === 1 && <EmailVerificationStep user={user} onComplete={() => window.location.reload()} />}
                        {step.id === 2 && <PersonalInfoStep onComplete={() => window.location.reload()} />}
                        {step.id === 3 && <HostelInfoStep onComplete={() => window.location.reload()} />}
                        {step.id === 4 && <PaymentSetupStep onComplete={() => window.location.reload()} />}
                        {step.id === 5 && <ApprovalStep approvalStatus={progress.approvalStatus} />}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Email Verification Step Component
const EmailVerificationStep = ({ user, onComplete }) => {
  const [resending, setResending] = useState(false);
  const [verificationLink, setVerificationLink] = useState(null);
  const [error, setError] = useState(null);

  const handleResend = async () => {
    setResending(true);
    setError(null);
    setVerificationLink(null);
    try {
      const response = await api.post('/onboarding/resend-verification');
      if (response.data.success) {
        alert('Verification email sent! Please check your inbox.');
      } else if (response.data.verificationLink) {
        // Development mode - show manual link
        setVerificationLink(response.data.verificationLink);
      }
    } catch (error) {
      const errorData = error.response?.data;
      if (errorData?.verificationLink) {
        // Show manual verification link in development
        setVerificationLink(errorData.verificationLink);
        setError(errorData.message || 'Email service not configured');
      } else {
        setError(errorData?.message || errorData?.error || 'Failed to resend verification email');
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="bg-blue-50 rounded-lg p-4">
      <p className="text-sm text-gray-700 mb-3">
        {user?.isEmailVerified 
          ? '✅ Your email has been verified!'
          : 'Please check your email and click the verification link to continue.'}
      </p>
      
      {error && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-3">
          <p className="text-sm text-yellow-800 mb-2 font-medium">⚠️ {error}</p>
          {verificationLink && (
            <div>
              <p className="text-xs text-yellow-700 mb-2">Development Mode: Use this link to verify manually:</p>
              <a
                href={verificationLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline break-all block"
              >
                {verificationLink}
              </a>
              <button
                onClick={() => window.open(verificationLink, '_blank')}
                className="mt-2 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
              >
                Open Verification Link
              </button>
            </div>
          )}
        </div>
      )}
      
      {verificationLink && !error && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
          <p className="text-sm text-green-800 mb-2">✅ Development Mode: Verification link generated</p>
          <a
            href={verificationLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-blue-600 hover:underline break-all block mb-2"
          >
            {verificationLink}
          </a>
          <button
            onClick={() => window.open(verificationLink, '_blank')}
            className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
          >
            Open Verification Link
          </button>
        </div>
      )}
      
      {!user?.isEmailVerified && (
        <button
          onClick={handleResend}
          disabled={resending}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {resending ? 'Sending...' : 'Resend Verification Email'}
        </button>
      )}
    </div>
  );
};

// Personal Info Step Component
const PersonalInfoStep = ({ onComplete }) => {
  const [formData, setFormData] = useState({
    nationalIdType: '',
    nationalIdNumber: '',
    dateOfBirth: '',
    gender: '',
    phone: ''
  });
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSendOTP = async () => {
    if (!formData.phone) {
      alert('Please enter your phone number');
      return;
    }
    setVerifying(true);
    try {
      const response = await api.post('/onboarding/send-phone-otp', { phone: formData.phone });
      if (response.data.success) {
        setOtpSent(true);
        alert('OTP sent to your phone via WhatsApp!');
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to send OTP');
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp) {
      alert('Please enter the OTP');
      return;
    }
    setVerifying(true);
    try {
      await api.post('/onboarding/verify-phone-otp', { otp });
      alert('Phone verified successfully!');
      setOtpSent(false);
    } catch (error) {
      alert(error.response?.data?.message || 'Invalid OTP');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.put('/onboarding/personal-info', formData);
      alert('Personal information saved successfully!');
      onComplete();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to save personal information');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">National ID Type</label>
          <select
            name="nationalIdType"
            value={formData.nationalIdType}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
            required
          >
            <option value="">Select ID Type</option>
            <option value="Ghana Card">Ghana Card</option>
            <option value="Passport">Passport</option>
            <option value="Driver License">Driver License</option>
            <option value="Voter ID">Voter ID</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">National ID Number</label>
          <input
            type="text"
            name="nationalIdNumber"
            value={formData.nationalIdNumber}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
            required
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
          <input
            type="date"
            name="dateOfBirth"
            value={formData.dateOfBirth}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
          <select
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
            required
          >
            <option value="">Select Gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
        <div className="flex gap-2">
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="0241234567"
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2"
            required
          />
          {!otpSent ? (
            <button
              type="button"
              onClick={handleSendOTP}
              disabled={verifying}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {verifying ? 'Sending...' : 'Send OTP'}
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter OTP"
                className="w-32 border border-gray-300 rounded-lg px-3 py-2"
                maxLength="6"
              />
              <button
                type="button"
                onClick={handleVerifyOTP}
                disabled={verifying}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                Verify
              </button>
            </div>
          )}
        </div>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting ? 'Saving...' : 'Save & Continue'}
      </button>
    </form>
  );
};

// Hostel Info Step Component
const HostelInfoStep = ({ onComplete }) => {
  const handleComplete = async () => {
    try {
      await api.post('/onboarding/complete-hostel-info');
      onComplete();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to complete hostel info step');
    }
  };

  return (
    <div className="bg-blue-50 rounded-lg p-4">
      <p className="text-sm text-gray-700 mb-4">
        Please add at least one hostel to continue. You can add your hostel from the dashboard.
      </p>
      <div className="flex gap-3">
        <button
          onClick={() => window.location.href = '/manager-dashboard?tab=hostels'}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Add Hostel
        </button>
        <button
          onClick={handleComplete}
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
        >
          I've Added My Hostel
        </button>
      </div>
    </div>
  );
};

// Payment Setup Step Component
const PaymentSetupStep = ({ onComplete }) => {
  const [usePaystack, setUsePaystack] = useState(false);
  const [subaccountCode, setSubaccountCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // TODO: Implement Paystack subaccount creation/verification
      await api.post('/onboarding/complete-payment-setup');
      alert('Payment setup completed!');
      onComplete();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to complete payment setup');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
        <p className="text-sm text-yellow-800">
          <strong>Note:</strong> You can skip Paystack setup and use manual payment verification. 
          You can always set up Paystack later from your dashboard settings.
        </p>
      </div>
      <div className="flex items-center">
        <input
          type="checkbox"
          id="usePaystack"
          checked={usePaystack}
          onChange={(e) => setUsePaystack(e.target.checked)}
          className="h-4 w-4 text-blue-600"
        />
        <label htmlFor="usePaystack" className="ml-2 text-sm font-medium text-gray-700">
          I want to use Paystack for online payments
        </label>
      </div>
      {usePaystack && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Paystack Subaccount Code (Optional)</label>
          <input
            type="text"
            value={subaccountCode}
            onChange={(e) => setSubaccountCode(e.target.value)}
            placeholder="ACCT_xxxxx"
            className="w-full border border-gray-300 rounded-lg px-3 py-2"
          />
          <p className="text-xs text-gray-500 mt-1">Leave empty to create a new subaccount automatically</p>
        </div>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting ? 'Saving...' : 'Continue'}
      </button>
    </form>
  );
};

// Approval Step Component
const ApprovalStep = ({ approvalStatus }) => {
  const status = approvalStatus?.status || 'pending';
  
  if (status === 'approved' || status === 'auto_approved') {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <p className="text-green-800 font-medium">
          ✅ Your account has been approved! You can now start managing your hostel.
        </p>
      </div>
    );
  }
  
  if (status === 'rejected') {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800 font-medium mb-2">❌ Your application was rejected</p>
        {approvalStatus?.rejectionReason && (
          <p className="text-sm text-red-700">Reason: {approvalStatus.rejectionReason}</p>
        )}
      </div>
    );
  }
  
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
      <p className="text-yellow-800">
        ⏳ Your application is being reviewed. You'll be notified once your account is approved.
        {approvalStatus?.autoApproved && ' (Auto-approved)'}
      </p>
    </div>
  );
};

export default Onboarding;

