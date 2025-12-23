import React, { useState, useRef, useEffect } from 'react';
import api from '../api/axiosConfig';
import { universities, universityLookup } from '../data/universities';

const AIChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: "Hello! I'm your AI assistant for HostelHub. I can help you with questions about Ghana universities, student hostels, booking processes, payments, policies, and accommodation details. What would you like to know?",
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  // University knowledge base
  const universityKnowledge = {
    'umat': {
      name: 'University of Mines and Technology (UMaT)',
      location: 'Tarkwa, Western Region',
      established: '1952',
      programs: 'Mining Engineering, Petroleum Engineering, Geological Engineering, Computer Science',
      hostels: 'Multiple hostels available with modern facilities',
      status: 'Active - Currently accepting bookings'
    },
    'knust': {
      name: 'Kwame Nkrumah University of Science and Technology (KNUST)',
      location: 'Kumasi, Ashanti Region',
      established: '1952',
      programs: 'Engineering, Medicine, Agriculture, Architecture, Business',
      hostels: 'Extensive hostel facilities available',
      status: 'Coming Soon - Hostel booking platform launching soon'
    },
    'uog': {
      name: 'University of Ghana (UoG)',
      location: 'Legon, Greater Accra Region',
      established: '1948',
      programs: 'Arts, Sciences, Business, Law, Medicine, Engineering',
      hostels: 'Multiple hostels with various amenities',
      status: 'Active - Currently accepting bookings'
    },
    'ttu': {
      name: 'Takoradi Technical University (TTU)',
      location: 'Takoradi, Western Region',
      established: '1963',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel facilities available for students',
      status: 'Coming Soon - Platform integration in progress'
    },
    'upsa': {
      name: 'University of Professional Studies (UPSA)',
      location: 'Accra, Greater Accra Region',
      established: '1965',
      programs: 'Business, Finance, Marketing, Management',
      hostels: 'Modern hostel accommodations available',
      status: 'Active - Currently accepting bookings'
    },
    'uds': {
      name: 'University for Development Studies (UDS)',
      location: 'Tamale, Northern Region',
      established: '1992',
      programs: 'Medicine, Agriculture, Development Studies, Business',
      hostels: 'Hostel facilities in multiple campuses',
      status: 'Coming Soon - Integration planned for next quarter'
    },
    'aamusted': {
      name: 'Akenten Appiah-Menka University (AAMUSTED)',
      location: 'Kumasi, Ashanti Region',
      established: '2020',
      programs: 'Education, Technology, Applied Sciences',
      hostels: 'Modern hostel facilities available',
      status: 'Active - Currently accepting bookings'
    },
    'winneba': {
      name: 'University of Education, Winneba (UEW)',
      location: 'Winneba, Central Region',
      established: '1992',
      programs: 'Education, Arts, Sciences, Business',
      hostels: 'Hostel accommodations available',
      status: 'Coming Soon - Platform development in progress'
    },
    'ucc': {
      name: 'University of Cape Coast (UCC)',
      location: 'Cape Coast, Central Region',
      established: '1962',
      programs: 'Education, Arts, Sciences, Business, Medicine',
      hostels: 'Multiple hostel facilities available',
      status: 'Coming Soon - Integration scheduled for next month'
    },
    'gimpa': {
      name: 'Ghana Institute of Management and Public Administration (GIMPA)',
      location: 'Accra, Greater Accra Region',
      established: '1961',
      programs: 'Business, Public Administration, Law',
      hostels: 'Limited hostel facilities available',
      status: 'Active - Currently accepting bookings'
    },
    'ktu': {
      name: 'Koforidua Technical University (KTU)',
      location: 'Koforidua, Eastern Region',
      established: '1997',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel facilities available',
      status: 'Coming Soon - Platform integration planned'
    },
    'htu': {
      name: 'Ho Technical University (HTU)',
      location: 'Ho, Volta Region',
      established: '1968',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel accommodations available',
      status: 'Coming Soon - Development in progress'
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Allow other components to open the chatbot (e.g., homepage CTA)
  useEffect(() => {
    const openHandler = () => setIsOpen(true);
    window.addEventListener('open-chatbot', openHandler);
    return () => window.removeEventListener('open-chatbot', openHandler);
  }, []);

  const normalize = (s) => (s || '').toLowerCase().trim();

  const extractUniversityFromMessage = (message) => {
    const lower = normalize(message);
    // Try direct lookups by code/name/fullName
    for (const u of universities) {
      if (
        lower.includes(u.code.toLowerCase()) ||
        lower.includes(u.name.toLowerCase()) ||
        lower.includes(u.fullName.toLowerCase())
      ) {
        return u;
      }
    }
    // Fallback: token-based matching using lookup map
    const tokens = lower.split(/[^a-z0-9]+/);
    for (const t of tokens) {
      if (universityLookup.has(t)) return universityLookup.get(t);
    }
    return null;
  };

  const countUniversitiesResponse = (message) => {
    const lower = normalize(message);
    const wantsActive = lower.includes('active');
    const wantsComing = lower.includes('coming') || lower.includes('soon');
    let list = universities;
    if (wantsActive) list = list.filter(u => u.status.toLowerCase() === 'active');
    if (wantsComing) list = list.filter(u => u.status.toLowerCase().includes('coming'));
    const total = list.length;
    const qualifier = wantsActive ? 'active ' : wantsComing ? 'coming soon ' : '';
    const names = list.slice(0, 6).map(u => u.name).join(', ');
    const more = total > 6 ? `, and ${total - 6} more` : '';
    return `We currently list ${total} ${qualifier}universit${total === 1 ? 'y' : 'ies'} on our site${total ? ` (e.g., ${names}${more})` : ''}.`;
  };

  const fetchHostelCountForUniversity = async (uni) => {
    try {
      // Fetch a large page and filter client-side by associated_school
      const { data } = await api.get('/hostels', {
        params: { page: 1, limit: 1000 }
      });
      const docs = data?.data?.docs || data?.data?.data?.docs || [];
      const matchers = [uni.code, uni.name, uni.fullName].map(s => s.toLowerCase());
      const count = docs.filter(h => {
        const school = normalize(h.associated_school);
        return school && matchers.some(m => school.includes(m));
      }).length;
      return count;
    } catch (e) {
      return null;
    }
  };

  const getBotResponse = async (userMessage) => {
    const message = userMessage.toLowerCase();
    
    // Q1: How many universities are there (optionally active/coming soon)?
    if (
      (message.includes('how many') && message.includes('universit')) ||
      (message.match(/\b(universit(?:y|ies))\b/) && message.includes('how many'))
    ) {
      return countUniversitiesResponse(message);
    }

    // Q2: How many hostels are in <University>?
    if (message.includes('how many') && message.includes('hostel')) {
      const uni = extractUniversityFromMessage(message);
      if (uni) {
        const count = await fetchHostelCountForUniversity(uni);
        if (count !== null) {
          return `We have ${count} hostel${count === 1 ? '' : 's'} listed for ${uni.fullName}.`;
        }
        return `I couldn't fetch the hostel count right now. Please try again in a moment.`;
      }
      return `Which university are you asking about? For example: "How many hostels are in KNUST?"`;
    }

    // Check for university-specific questions
    for (const [key, info] of Object.entries(universityKnowledge)) {
      if (message.includes(key) || message.includes(info.name.toLowerCase())) {
        return `Here's information about ${info.name}:

📍 **Location:** ${info.location}
📅 **Established:** ${info.established}
🎓 **Popular Programs:** ${info.programs}
🏠 **Hostels:** ${info.hostels}
✅ **Status:** ${info.status}

Would you like to know more about any specific aspect or another university?`;
      }
    }

    // General questions responses
    if (message.includes('hostel') || message.includes('accommodation')) {
      return `Great question about accommodation! Here's what I can help you with:

🏠 **Hostel Booking:** You can book hostels at active universities like UMaT, UoG, UPSA, AAMUSTED, and GIMPA.

📋 **How to Book:**
1. Register or login to your account
2. Browse available hostels by university
3. Select your preferred room type
4. Complete the booking process

💰 **Payment:** Secure online payment options available
📞 **Support:** 24/7 customer support for any issues

Which university are you interested in? I can provide specific information about their hostel facilities.`;
    }

    if (message.includes('register') || message.includes('sign up')) {
      return `To register for hostel bookings:

1. **Click the "Sign Up" button** on the homepage
2. **Fill in your details** including:
   - Full name
   - Email address
   - Phone number
   - University/institution
   - Student ID (if applicable)
3. **Login and start browsing** hostels!

📱 **Quick Registration:** Takes less than 2 minutes
🔒 **Secure:** Your data is protected with encryption
✅ **Free:** No registration fees

Need help with the registration process?`;
    }

    if (message.includes('login') || message.includes('sign in')) {
      return `To login to your account:

1. **Click the "Login" button** on the homepage
2. **Enter your credentials:**
   - Email address
   - Password
3. **Access your dashboard** to:
   - View bookings
   - Manage reservations
   - Update profile
   - Contact support

🔑 **Forgot Password?** Click "Forgot Password" on the login page
📧 **Email Issues?** Check your spam folder or contact support
🆘 **Need Help?** I'm here to assist you!

Is there anything specific about logging in you'd like to know?`;
    }

    if (message.includes('cost') || message.includes('price') || message.includes('fee')) {
      return `Hostel pricing varies by university and room type:

💰 **Price Range:**
- **Shared Rooms:** GHS 200-400 per semester
- **Single Rooms:** GHS 400-800 per semester
- **Premium Rooms:** GHS 600-1200 per semester

📊 **Factors Affecting Price:**
- University location
- Room amenities
- Shared vs private facilities
- Meal plans included

💡 **Tips to Save:**
- Book early for better rates
- Consider shared accommodations
- Check for student discounts

Which university are you considering? I can provide more specific pricing information.`;
    }

    if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
      return `Hello! 👋 Welcome to Perfect Accommodation! 

I'm here to help you with:
🏠 Hostel and accommodation information
🎓 University details and programs
📋 Booking processes and requirements
💰 Pricing and payment information
📞 Support and contact details

What would you like to know? You can ask about specific universities, hostel facilities, or the booking process!`;
    }

    // For all unmatched questions: run a web search and return summary/URL
    const search = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(userMessage)}&format=json&no_html=1&skip_disambig=1`);
    const result = await search.json();
    let response = result.AbstractText || result.RelatedTopics?.[0]?.Text || null;
    if (!response) {
      // fallback if API provides no concise answer
      response = `I searched the web for you. Here are some results: https://duckduckgo.com/?q=${encodeURIComponent(userMessage)}`;
    }
    return `${response}\n\n(Answered with latest web info)`;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage = {
      id: messages.length + 1,
      type: 'user',
      text: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    // Simulate typing delay and support async response
    setTimeout(async () => {
      const responseText = await getBotResponse(inputValue);
      const botResponse = {
        id: messages.length + 2,
        type: 'bot',
        text: responseText,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botResponse]);
      setIsTyping(false);
    }, 1000 + Math.random() * 1000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <>
      {/* Chatbot Toggle Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-110 ${
            isOpen ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isOpen ? (
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          )}
        </button>
      </div>

      {/* Chatbot Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-80 h-96 bg-white rounded-lg shadow-2xl border border-gray-200 flex flex-col">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center mr-3">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-semibold">AI Assistant</h3>
                  <p className="text-xs opacity-90">Online now</p>
                </div>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                    message.type === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                  <p className={`text-xs mt-1 ${
                    message.type === 'user' ? 'text-blue-100' : 'text-gray-500'
                  }`}>
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
            
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-800 px-4 py-2 rounded-lg">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex space-x-2">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about hostels, booking, payments, or any FAQ..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AIChatbot;
