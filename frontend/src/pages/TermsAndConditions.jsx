import React from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const TermsAndConditions = () => {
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
            Terms & Conditions
          </h1>
          <p className="text-xl md:text-2xl text-gray-200 max-w-3xl mx-auto leading-relaxed">
            Understand your rights and responsibilities as a HostelHub user.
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
            
            {/* Section 1: Introduction */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                1. Introduction
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                Welcome to HostelHub. By using our website, you agree to comply with these terms. These Terms and Conditions 
                govern your use of our platform and constitute a legally binding agreement between you and HostelHub. 
                Please read these terms carefully before using our services.
              </p>
            </div>

            {/* Section 2: Account Responsibilities */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                2. Account Responsibilities
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                Users are responsible for maintaining the confidentiality of their login credentials. You agree to provide 
                accurate and complete information during registration and to update your information as necessary. You are 
                responsible for all activities that occur under your account and must notify us immediately of any 
                unauthorized use.
              </p>
            </div>

            {/* Section 3: Booking Policies */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                3. Booking Policies
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                All bookings are subject to availability. Cancellation terms apply as outlined per hostel. We facilitate 
                bookings between students and hostel managers, and each booking is subject to the specific policies of the 
                individual hostel. Please review all terms before confirming your booking.
              </p>
            </div>

            {/* Section 4: Acceptable Use */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                4. Acceptable Use
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                You agree not to misuse the platform or engage in fraudulent activity. This includes, but is not limited to, 
                creating fake accounts, posting false information, spamming, or attempting to circumvent platform security 
                measures. Violations may result in account suspension or termination.
              </p>
            </div>

            {/* Section 5: Limitation of Liability */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                5. Limitation of Liability
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                HostelHub is not liable for indirect or incidental damages resulting from use of our service. While we 
                strive to provide accurate information and reliable service, we cannot guarantee the accuracy of hostel 
                listings or the quality of accommodations. Users book at their own risk.
              </p>
            </div>

            {/* Section 6: Manager-Specific Terms */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                6. Manager & Hostel Owner Responsibilities
              </h2>
              <div className="space-y-4">
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.1 Account Verification:</strong> As a manager, you must verify your email address before your account is activated. 
                  You agree to provide accurate personal and business information during registration, including valid identification 
                  documents when requested. False or misleading information may result in immediate account termination.
                </p>
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.2 Hostel Listing Requirements:</strong> You are responsible for ensuring all hostel information is accurate, 
                  up-to-date, and truthful. This includes room availability, pricing, amenities, location details, and images. 
                  You must promptly update listings when information changes. Misleading or false listings may result in removal 
                  from the platform and account suspension.
                </p>
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.3 Booking Management:</strong> You agree to honor all confirmed bookings made through HostelHub. 
                  You must respond to booking requests in a timely manner and maintain accurate availability calendars. 
                  Cancelling confirmed bookings without valid reasons may result in penalties and account restrictions.
                </p>
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.4 Payment & Commission:</strong> HostelHub may charge service fees or commissions on bookings. 
                  You agree to comply with all payment terms and fee structures as communicated. Payment processing details and 
                  schedules will be provided separately. You are responsible for maintaining valid payment information.
                </p>
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.5 Content Ownership:</strong> By listing your hostel, you grant HostelHub permission to display, 
                  promote, and use your hostel information, images, and content for platform purposes. You warrant that you own 
                  or have rights to all content you submit and that it does not infringe on any third-party rights.
                </p>
                <p className="text-lg text-gray-700 leading-relaxed">
                  <strong className="text-gray-900">6.6 Compliance & Legal Requirements:</strong> You must comply with all local laws, regulations, 
                  and licensing requirements applicable to operating a hostel or accommodation business. You are solely responsible 
                  for obtaining necessary permits, licenses, and insurance. HostelHub is not liable for your failure to comply 
                  with legal requirements.
                </p>
              </div>
            </div>

            {/* Section 7: Amendments */}
            <div className="mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
                7. Amendments
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed">
                We may update these terms periodically. Continued use means acceptance of the new terms. We will notify 
                users of significant changes through email or platform notifications. It is your responsibility to review 
                these terms regularly to stay informed of any updates.
              </p>
            </div>

            {/* Closing Statement */}
            <div className="border-t border-gray-200 pt-8">
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-4">
                  Thank You for Choosing HostelHub
                </h3>
                <p className="text-gray-700 leading-relaxed mb-4">
                  Your satisfaction and security are our priority. We are committed to providing you with a safe, 
                  reliable, and user-friendly platform for all your accommodation needs.
                </p>
                <p className="text-sm text-gray-600">
                  For legal inquiries or questions about these terms, please contact{' '}
                  <a 
                    href="mailto:legal@hostelhub.com" 
                    className="text-blue-600 hover:text-blue-800 font-medium transition-colors duration-200"
                  >
                    legal@hostelhub.com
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

export default TermsAndConditions;
