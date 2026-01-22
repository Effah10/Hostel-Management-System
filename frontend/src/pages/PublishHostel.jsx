import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axiosConfig';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import PasswordStrengthIndicator from '../components/PasswordStrengthIndicator';


const PublishHostel = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [currentStep, setCurrentStep] = useState(1); // 1: Account Info, 2: Email Verification

  // Manager/Owner Details
  const [managerData, setManagerData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });

  // Email Verification
  const [verificationCode, setVerificationCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [devCode, setDevCode] = useState(null); // For development mode

  // Password validation
  const [isPasswordValid, setIsPasswordValid] = useState(false);

  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const handleManagerChange = (e) => {
    const { name, value } = e.target;
    setManagerData(prev => ({
      ...prev,
      [name]: value
    }));
    // Reset email verification state when email changes
    if (name === 'email') {
      setEmailVerified(false);
      setVerificationCode('');
      setDevCode(null);
    }
    // Reset password validation when password is cleared
    if (name === 'password' && !value) {
      setIsPasswordValid(false);
    }
  };

  const handleSendVerificationCode = async () => {
    if (!managerData.email) {
      setError('Please enter your email address first');
      return;
    }

    setSendingCode(true);
    setError(null);

    try {
      const response = await api.post('/auth/send-verification-code', {
        email: managerData.email
      });

      if (response.data.success) {
        setSuccessMessage('Verification code sent to your email!');
        
        // In development mode, show the code
        if (response.data.verificationCode) {
          setDevCode(response.data.verificationCode);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send verification code. Please try again.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setError('Please enter a valid 6-digit verification code');
      return;
    }

    setVerifyingCode(true);
    setError(null);

    try {
      const response = await api.post('/auth/verify-email-code', {
        email: managerData.email,
        code: verificationCode
      });

      if (response.data.success) {
        setEmailVerified(true);
        setSuccessMessage('✅ Email verified successfully! You can now create your account.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid verification code. Please try again.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handlePasswordValidation = (isValid, metCount) => {
    setIsPasswordValid(isValid);
  };

  const validateStep1 = () => {
    if (!managerData.fullName || !managerData.email || !managerData.phone || 
        !managerData.password || !managerData.confirmPassword) {
      setError('Please fill in all required fields');
      return false;
    }

    if (!isPasswordValid) {
      setError('Password is too weak. Please meet at least 4 out of 5 password requirements.');
      return false;
    }

    if (managerData.password !== managerData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    if (!agreedToTerms) {
      setError('Please agree to the terms and conditions');
      return false;
    }

    return true;
  };

  const handleNextStep = () => {
    setError(null);
    
    if (currentStep === 1) {
      if (validateStep1()) {
        // Send verification code when moving to verification step
        handleSendVerificationCode();
        setCurrentStep(2);
        window.scrollTo(0, 0);
      }
    }
  };

  const handlePreviousStep = () => {
    setCurrentStep(1);
    setError(null);
    setEmailVerified(false);
    setVerificationCode('');
    setDevCode(null);
    window.scrollTo(0, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage('');

    // Ensure email is verified before creating account
    if (!emailVerified) {
      setError('Please verify your email before creating your account');
      setLoading(false);
      return;
    }

    try {
      // Register the manager with emailVerified flag
      const registerResponse = await api.post('/auth/register', {
        name: managerData.fullName,
        email: managerData.email,
        password: managerData.password,
        role: 'manager',
        contact: {
          phone: managerData.phone
        },
        emailVerified: true // Indicate that email was verified before registration
      });

      if (!registerResponse.data.success) {
        throw new Error('Failed to register manager account');
      }

      const user = registerResponse.data.data.user;
      const token = registerResponse.data.data.token;

      // Store token and user data
      if (token) {
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
      }

      setSuccessMessage('🎉 Account created successfully! Redirecting to your dashboard...');
      
      // Wait 2 seconds then redirect to manager dashboard
      setTimeout(() => {
        navigate('/manager-dashboard');
      }, 2000);

    } catch (err) {
      console.error('Error creating account:', err);
      setError(err.response?.data?.message || 'Failed to create account. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* Hero Section (aligned with HomePage look & feel) */}
      <section className="relative min-h-[60vh] flex items-center justify-center bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url('data:image/svg+xml;base64,${btoa(`
              <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#374151" stroke-width="1" opacity="0.1"/>
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="#1e3a8a"/>
                <rect width="100%" height="100%" fill="url(#grid)"/>
              </svg>
            `)}')`
          }}
        />
        <div className="absolute inset-0 bg-black bg-opacity-60"></div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
            Publish Your <span className="text-blue-400">Hostel</span>
          </h1>
          <p className="text-lg md:text-xl text-gray-200 mb-8 leading-relaxed max-w-3xl mx-auto">
            List your property for free and connect with thousands of students across Ghana.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => {
                const el = document.getElementById('publish-form');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center px-8 py-4 text-lg font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 focus:outline-none focus:ring-4 focus:ring-blue-300 transition-all duration-300 transform hover:scale-105 shadow-lg"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Start Publishing
            </button>
            <div className="inline-flex items-center justify-center px-8 py-4 text-lg font-semibold text-white bg-gradient-to-r from-yellow-500 to-orange-500 rounded-lg select-none shadow-lg">
              ✨ FREE Listing - 0 GHS
            </div>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute top-10 right-10 w-32 h-32 bg-blue-500 bg-opacity-20 rounded-full animate-pulse"></div>
        <div className="absolute bottom-20 left-10 w-24 h-24 bg-purple-500 bg-opacity-20 rounded-full animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute top-1/3 right-20 w-16 h-16 bg-indigo-500 bg-opacity-20 rounded-full animate-pulse" style={{animationDelay: '2s'}}></div>
      </section>

      <div className="py-12 px-4 sm:px-6 lg:px-8">
        <div id="publish-form" className="max-w-5xl mx-auto">

          {/* Progress Steps - Enhanced */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-center">
              <div className={`flex items-center ${currentStep >= 1 ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                  currentStep >= 1 ? 'border-blue-600 bg-blue-600 text-white shadow-lg scale-110' : 'border-gray-300 bg-gray-50'
                }`}>
                  <span className="text-lg font-bold">1</span>
                </div>
                <span className="ml-3 font-semibold text-lg">Account Details</span>
              </div>
              
              <div className={`w-32 h-2 mx-6 rounded-full transition-all ${
                currentStep >= 2 ? 'bg-gradient-to-r from-blue-600 to-purple-600' : 'bg-gray-300'
              }`}></div>
              
              <div className={`flex items-center ${currentStep >= 2 ? 'text-purple-600' : 'text-gray-400'}`}>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                  currentStep >= 2 ? 'border-purple-600 bg-purple-600 text-white shadow-lg scale-110' : 'border-gray-300 bg-gray-50'
                }`}>
                  <span className="text-lg font-bold">2</span>
                </div>
                <span className="ml-3 font-semibold text-lg">Email Verification</span>
              </div>
            </div>
          </div>

          {/* Success Message */}
          {successMessage && (
            <div className="mb-6 bg-green-50 border-2 border-green-200 rounded-lg p-6 text-center">
              <div className="text-4xl mb-4">🎉</div>
              <p className="text-green-800 font-semibold text-lg">{successMessage}</p>
              <p className="text-green-600 mt-2">Redirecting to your dashboard...</p>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-red-800">{error}</p>
              </div>
            </div>
          )}

          {/* Form Container */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8">
            <form onSubmit={handleSubmit} autoComplete="off">
              {/* Step 1: Manager/Owner Details */}
              {currentStep === 1 && (
                <div className="space-y-8">
                  {/* Section Header */}
                  <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg p-6 border-2 border-yellow-200 shadow-sm">
                    <div className="flex items-center mb-2">
                      <div className="bg-yellow-100 rounded-lg p-3 mr-3">
                        <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <h3 className="text-2xl font-bold text-gray-900">Owner/Manager Account</h3>
                    </div>
                    <p className="text-sm text-gray-600">Create your account to manage your hostel listings</p>
                  </div>

                  {/* Personal Information Section */}
                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm">
                    <div className="flex items-center mb-4">
                      <div className="bg-blue-100 rounded-lg p-2 mr-3">
                        <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h4 className="text-lg font-semibold text-gray-900">Personal Information</h4>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          name="fullName"
                          value={managerData.fullName}
                          onChange={handleManagerChange}
                          required
                          autoComplete="off"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                          placeholder="Enter your full name"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Email Address <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          name="email"
                          value={managerData.email}
                          onChange={handleManagerChange}
                          required
                          autoComplete="off"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                          placeholder="your.email@example.com"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Phone Number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          value={managerData.phone}
                          onChange={handleManagerChange}
                          required
                          autoComplete="off"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                          placeholder="+233 24 123 4567"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Security Section */}
                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm">
                    <div className="flex items-center mb-4">
                      <div className="bg-green-100 rounded-lg p-2 mr-3">
                        <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <h4 className="text-lg font-semibold text-gray-900">Security</h4>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Create Password <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="password"
                          name="password"
                          value={managerData.password}
                          onChange={handleManagerChange}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                          placeholder="Create a strong password"
                        />
                        {/* Password Strength Indicator */}
                        {managerData.password && (
                          <div className="mt-3 bg-gray-50 rounded-lg p-3 border border-gray-200">
                            <PasswordStrengthIndicator 
                              password={managerData.password} 
                              onValidationChange={handlePasswordValidation}
                            />
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Confirm Password <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="password"
                          name="confirmPassword"
                          value={managerData.confirmPassword}
                          onChange={handleManagerChange}
                          required
                          autoComplete="new-password"
                          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all ${
                            managerData.confirmPassword && managerData.password !== managerData.confirmPassword
                              ? 'border-red-300 bg-red-50'
                              : managerData.confirmPassword && managerData.password === managerData.confirmPassword
                              ? 'border-green-300 bg-green-50'
                              : 'border-gray-300'
                          }`}
                          placeholder="Re-enter your password"
                        />
                        {managerData.confirmPassword && (
                          <div className="mt-2">
                            {managerData.password === managerData.confirmPassword ? (
                              <div className="flex items-center text-sm text-green-600">
                                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Passwords match
                              </div>
                            ) : (
                              <div className="flex items-center text-sm text-red-600">
                                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                                Passwords do not match
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Terms Agreement */}
                  <div className="bg-blue-50 rounded-lg p-6 border-2 border-blue-200">
                    <div className="flex items-start">
                      <input
                        type="checkbox"
                        id="terms"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-1 h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                      <label htmlFor="terms" className="ml-3 block text-sm text-gray-700">
                        I agree to the <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">Terms and Conditions</a> and <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">Privacy Policy</a>
                      </label>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={!isPasswordValid || managerData.password !== managerData.confirmPassword}
                    className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-semibold text-lg transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    Continue to Email Verification →
                  </button>
                </div>
              )}

              {/* Step 2: Email Verification */}
              {currentStep === 2 && (
                <div className="space-y-8">
                  {/* Section Header */}
                  <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg p-6 border-2 border-blue-200 shadow-sm">
                    <div className="flex items-center mb-2">
                      <div className="bg-blue-100 rounded-lg p-3 mr-3">
                        <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <h3 className="text-2xl font-bold text-gray-900">Email Verification</h3>
                    </div>
                    <p className="text-sm text-gray-600">Verify your email address to create your account</p>
                  </div>

                  {/* Email Verification Content */}
                  <div className="bg-gray-50 rounded-lg p-6 border border-gray-200 shadow-sm">
                    <div className="space-y-6">
                      {/* Email Display */}
                      <div className="bg-white rounded-lg p-4 border-2 border-blue-200">
                        <p className="text-sm text-gray-600 mb-1">Verification code sent to:</p>
                        <p className="text-lg font-semibold text-gray-900">{managerData.email}</p>
                      </div>

                      {/* Development Mode Code Display */}
                      {devCode && (
                        <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4">
                          <p className="text-sm font-semibold text-yellow-800 mb-2">🔧 Development Mode</p>
                          <p className="text-sm text-yellow-700 mb-2">Email service not configured. Use this verification code:</p>
                          <div className="bg-white rounded-lg p-4 border border-yellow-300">
                            <p className="text-3xl font-bold text-center text-yellow-700 tracking-widest">{devCode}</p>
                          </div>
                        </div>
                      )}

                      {/* Verification Code Input */}
                      {!emailVerified ? (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Enter Verification Code <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={verificationCode}
                              onChange={(e) => {
                                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                                setVerificationCode(value);
                              }}
                              placeholder="000000"
                              maxLength={6}
                              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-center text-2xl font-bold tracking-widest"
                            />
                            <p className="text-xs text-gray-500 mt-2">Enter the 6-digit code sent to your email</p>
                          </div>

                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={handleVerifyCode}
                              disabled={verifyingCode || verificationCode.length !== 6}
                              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                            >
                              {verifyingCode ? (
                                <span className="flex items-center justify-center gap-2">
                                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                  Verifying...
                                </span>
                              ) : (
                                'Verify Email'
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={handleSendVerificationCode}
                              disabled={sendingCode}
                              className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {sendingCode ? 'Sending...' : 'Resend Code'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-green-50 border-2 border-green-300 rounded-lg p-6 text-center">
                          <div className="text-5xl mb-4">✅</div>
                          <p className="text-lg font-semibold text-green-800 mb-2">Email Verified Successfully!</p>
                          <p className="text-sm text-green-700">You can now create your account</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submit Buttons */}
                  <div className="flex gap-4 pt-4">
                    <button
                      type="button"
                      onClick={handlePreviousStep}
                      className="flex-1 px-6 py-4 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold text-lg transition-all"
                    >
                      ← Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !emailVerified}
                      className="flex-1 px-6 py-4 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 font-semibold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
                    >
                      {loading ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Creating Account...
                        </span>
                      ) : (
                        '🚀 Create Account'
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default PublishHostel;
