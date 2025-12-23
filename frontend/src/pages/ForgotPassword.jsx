import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axiosConfig';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState('');
  const [resetUrl, setResetUrl] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const response = await api.post('/auth/forgot-password', {
        email: email,
      });

      console.log('Forgot password response:', response.data);
      
      // If in development mode, store the reset URL
      if (response.data.resetUrl) {
        setResetUrl(response.data.resetUrl);
      }
      
      setEmailSent(true);
    } catch (error) {
      console.error('Forgot password error:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to send reset email. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (emailSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 flex items-center justify-center px-4">
        <div className="max-w-md w-full">
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-2xl p-8 text-center">
            {/* Logo */}
            <div className="flex items-center justify-center mb-6">
              <Link to="/" className="flex items-center">
                <div className="h-12 w-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center mr-3">
                  <svg className="h-7 w-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <span className="text-2xl font-bold text-white">HostelHub</span>
              </Link>
            </div>

            {/* Success Icon */}
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <h2 className="text-2xl font-bold text-white mb-4">Check Your Email</h2>
            <p className="text-blue-200 mb-6">
              {resetUrl ? (
                <>
                  A password reset link has been generated for <strong className="text-white">{email}</strong>. 
                  <br /><br />
                  <strong className="text-white">Development Mode:</strong> Click the link below to reset your password.
                  <br />
                  <a 
                    href={resetUrl} 
                    className="text-purple-300 hover:text-purple-200 underline break-all mt-2 block"
                  >
                    {resetUrl}
                  </a>
                </>
              ) : (
                <>
                  We've sent a password reset link to <strong className="text-white">{email}</strong>. 
                  Please check your email and follow the instructions to reset your password.
                </>
              )}
            </p>

            <div className="space-y-4">
              <Link
                to="/login"
                className="w-full inline-flex justify-center items-center px-6 py-3 border border-transparent text-base font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-300 shadow-lg transform hover:scale-105"
              >
                Back to Login
              </Link>
              
              <button
                onClick={() => {
                  setEmailSent(false);
                  setEmail('');
                }}
                className="w-full inline-flex justify-center items-center px-6 py-3 border border-blue-300 text-base font-medium rounded-lg text-blue-300 bg-white/10 backdrop-blur-sm hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-300"
              >
                Try Different Email
              </button>
            </div>

            <div className="mt-6 text-sm text-blue-300">
              <p>
                Didn't receive the email? Check your spam folder or{' '}
                <button
                  onClick={() => {
                    setEmailSent(false);
                    setEmail('');
                  }}
                  className="text-white hover:text-blue-200 transition duration-200 underline"
                >
                  try again
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 flex">
      {/* Left Section - Forgot Password Form */}
      <div className="flex-1 flex flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          {/* Logo and Header */}
          <div className="mb-8">
            <div className="flex items-center mb-6">
              <Link to="/" className="flex items-center">
                <div className="h-10 w-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center mr-3">
                  <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <span className="text-2xl font-bold text-white">HostelHub</span>
              </Link>
            </div>
            
            <div>
              <h2 className="text-3xl font-bold text-white">Forgot Password?</h2>
              <p className="mt-2 text-sm text-blue-200">
                No worries! Enter your email address and we'll send you a link to reset your password.
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 bg-red-500/20 border border-red-500/50 rounded-lg p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-red-300">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Forgot Password Form */}
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-blue-100 mb-2">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none rounded-lg relative block w-full px-4 py-3 border border-blue-300 bg-white/10 backdrop-blur-sm placeholder-blue-200 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition duration-200"
                placeholder="Enter your email address"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition duration-300 shadow-lg transform hover:scale-105"
              >
                {loading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Sending reset link...
                  </div>
                ) : (
                  'Send Reset Link'
                )}
              </button>
            </div>

            {/* Footer Links */}
            <div className="text-center space-y-2">
              <Link
                to="/login"
                className="block text-sm text-blue-300 hover:text-white transition duration-200"
              >
                ← Back to Login
              </Link>
              <p className="text-sm text-blue-200">
                Don't have an account?{' '}
                <Link
                  to="/register"
                  className="font-medium text-blue-300 hover:text-white transition duration-200"
                >
                  Sign up
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>

      {/* Right Section - Help & Support */}
      <div className="hidden lg:block relative w-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 flex flex-col justify-center items-center px-12 py-8 text-white overflow-y-auto">
          {/* Main Message */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-4">
              Need Help{' '}
              <span className="text-purple-400">Accessing</span>{' '}
              Your Account?
            </h1>
            <p className="text-xl text-blue-100 leading-relaxed">
              We understand that forgetting your password can be frustrating. 
              Our secure password reset process will have you back in your account in no time.
            </p>
          </div>

          {/* Help Card */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 max-w-md shadow-2xl mb-6">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold text-white mb-2">Password Reset Process</h3>
              <p className="text-blue-100">Simple and secure</p>
            </div>
            
            {/* Process Steps */}
            <div className="space-y-4">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                  1
                </div>
                <span className="text-blue-100">Enter your email address</span>
              </div>
              <div className="flex items-center">
                <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                  2
                </div>
                <span className="text-blue-100">Check your email inbox</span>
              </div>
              <div className="flex items-center">
                <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                  3
                </div>
                <span className="text-blue-100">Click the reset link</span>
              </div>
              <div className="flex items-center">
                <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                  4
                </div>
                <span className="text-blue-100">Create a new password</span>
              </div>
            </div>
          </div>

          {/* Support Info */}
          <div className="text-center w-full max-w-md">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 shadow-lg">
              <h4 className="text-lg font-semibold text-white mb-2">Still Having Trouble?</h4>
              <p className="text-blue-200 mb-4">
                Our support team is here to help you regain access to your account.
              </p>
              <Link
                to="/contact"
                className="inline-flex items-center px-6 py-3 border border-blue-300 rounded-lg text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-300 shadow-lg transform hover:scale-105"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                Contact Support
              </Link>
            </div>
          </div>
        </div>

        {/* Decorative Elements */}
        <div className="absolute top-10 right-10 w-32 h-32 bg-purple-500/20 rounded-full animate-pulse pointer-events-none"></div>
        <div className="absolute bottom-20 left-10 w-24 h-24 bg-blue-500/20 rounded-full animate-pulse pointer-events-none" style={{animationDelay: '1s'}}></div>
        <div className="absolute top-1/3 right-20 w-16 h-16 bg-green-500/20 rounded-full animate-pulse pointer-events-none" style={{animationDelay: '2s'}}></div>
      </div>
    </div>
  );
};

export default ForgotPassword;