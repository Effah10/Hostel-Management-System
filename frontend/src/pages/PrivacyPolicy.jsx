import React from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-20 pb-16 bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 text-white overflow-hidden">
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
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Privacy Policy
          </h1>
          <p className="text-xl md:text-2xl text-gray-200 max-w-3xl mx-auto leading-relaxed">
            Your privacy and trust mean everything to us.
          </p>
        </div>
        <div className="absolute top-10 right-10 w-32 h-32 bg-blue-500/20 rounded-full animate-pulse"></div>
        <div className="absolute bottom-20 left-10 w-24 h-24 bg-purple-500/20 rounded-full animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute top-1/3 right-20 w-16 h-16 bg-indigo-500/20 rounded-full animate-pulse" style={{animationDelay: '2s'}}></div>
      </section>

      {/* Content Section */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12">
            
            {/* Section 1: Information We Collect */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                1. Information We Collect
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                We collect basic user information such as name, email, and booking details to improve your experience. 
                This includes personal details you provide during registration, booking information, communication preferences, 
                and usage data to help us enhance our platform's functionality.
              </p>
            </div>

            {/* Section 2: How We Use Your Information */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                2. How We Use Your Information
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                Data is used to personalize your experience, improve platform functionality, and communicate updates. 
                We use your information to process bookings, send important notifications, provide customer support, 
                and continuously improve our services to better serve your accommodation needs.
              </p>
            </div>

            {/* Section 3: Data Protection */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                3. Data Protection
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                HostelHub uses encryption and secure servers to protect your personal data. We implement industry-standard 
                security measures including SSL encryption, secure data storage, regular security audits, and access controls 
                to ensure your information remains safe and confidential.
              </p>
            </div>

            {/* Section 4: Third-Party Services */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                4. Third-Party Services
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                We only share necessary information with trusted partners such as payment or authentication providers. 
                These partnerships are essential for platform functionality and are governed by strict data protection 
                agreements to ensure your information is handled securely and responsibly.
              </p>
            </div>

            {/* Section 5: Your Rights */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                5. Your Rights
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                You can update or delete your information at any time by contacting support@hostelhub.com. 
                You have the right to access, modify, or request deletion of your personal data. We are committed 
                to transparency and will respond to all data-related requests within 30 days.
              </p>
            </div>

            {/* Closing Note */}
            <div className="border-t border-gray-200 pt-8">
              <div className="bg-gray-50 rounded-lg p-6">
                <p className="text-sm text-gray-600 mb-2">
                  <strong>Updated on:</strong> {new Date().toLocaleDateString('en-US', { 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
                <p className="text-sm text-gray-600">
                  For any concerns or questions about this Privacy Policy, please reach out to{' '}
                  <a 
                    href="mailto:support@hostelhub.com" 
                    className="text-indigo-600 hover:text-indigo-800 font-medium transition-colors duration-200"
                  >
                    support@hostelhub.com
                  </a>
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
