import React, { useState, useRef, useEffect } from 'react';
import api from '../api/axiosConfig';
import { universities, universityLookup } from '../data/universities';

const AIChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: "Hello! I'm your HostelHub assistant. I can help with university availability, hostel booking steps, listing a hostel, and general hostel management questions. What would you like to know?",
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
      hostels: 'Multiple hostels available with modern facilities'
    },
    'knust': {
      name: 'Kwame Nkrumah University of Science and Technology (KNUST)',
      location: 'Kumasi, Ashanti Region',
      established: '1952',
      programs: 'Engineering, Medicine, Agriculture, Architecture, Business',
      hostels: 'Extensive hostel facilities available'
    },
    'uog': {
      name: 'University of Ghana (UoG)',
      location: 'Legon, Greater Accra Region',
      established: '1948',
      programs: 'Arts, Sciences, Business, Law, Medicine, Engineering',
      hostels: 'Multiple hostels with various amenities'
    },
    'ttu': {
      name: 'Takoradi Technical University (TTU)',
      location: 'Takoradi, Western Region',
      established: '1963',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel facilities available for students'
    },
    'upsa': {
      name: 'University of Professional Studies (UPSA)',
      location: 'Accra, Greater Accra Region',
      established: '1965',
      programs: 'Business, Finance, Marketing, Management',
      hostels: 'Modern hostel accommodations available'
    },
    'uds': {
      name: 'University for Development Studies (UDS)',
      location: 'Tamale, Northern Region',
      established: '1992',
      programs: 'Medicine, Agriculture, Development Studies, Business',
      hostels: 'Hostel facilities in multiple campuses'
    },
    'aamusted': {
      name: 'Akenten Appiah-Menka University (AAMUSTED)',
      location: 'Kumasi, Ashanti Region',
      established: '2020',
      programs: 'Education, Technology, Applied Sciences',
      hostels: 'Modern hostel facilities available'
    },
    'winneba': {
      name: 'University of Education, Winneba (UEW)',
      location: 'Winneba, Central Region',
      established: '1992',
      programs: 'Education, Arts, Sciences, Business',
      hostels: 'Hostel accommodations available'
    },
    'ucc': {
      name: 'University of Cape Coast (UCC)',
      location: 'Cape Coast, Central Region',
      established: '1962',
      programs: 'Education, Arts, Sciences, Business, Medicine',
      hostels: 'Multiple hostel facilities available'
    },
    'gimpa': {
      name: 'Ghana Institute of Management and Public Administration (GIMPA)',
      location: 'Accra, Greater Accra Region',
      established: '1961',
      programs: 'Business, Public Administration, Law',
      hostels: 'Limited hostel facilities available'
    },
    'ktu': {
      name: 'Koforidua Technical University (KTU)',
      location: 'Koforidua, Eastern Region',
      established: '1997',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel facilities available'
    },
    'htu': {
      name: 'Ho Technical University (HTU)',
      location: 'Ho, Volta Region',
      established: '1968',
      programs: 'Engineering, Business, Applied Sciences',
      hostels: 'Hostel accommodations available'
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
  const includesAny = (text, keywords) => keywords.some((k) => text.includes(k));
  const isGreeting = (text) => {
    const trimmed = text.trim();
    if (trimmed.length > 20) return false;
    return includesAny(trimmed, ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening']);
  };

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
    return `We currently list ${total} ${qualifier}universit${total === 1 ? 'y' : 'ies'} on the platform${total ? ` (e.g., ${names}${more})` : ''}.`;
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
    const message = normalize(userMessage);

    if (!message) {
      return 'Ask me about universities, hostel listings, booking steps, or managing a hostel.';
    }

    if (isGreeting(message)) {
      return 'Hi! I can help you find hostels, understand booking steps, or guide managers on listing and managing properties. What do you need?';
    }

    if (includesAny(message, ['thanks', 'thank you', 'appreciate'])) {
      return "You're welcome. Ask me anything else about HostelHub or hostel management.";
    }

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
        return 'I could not fetch the hostel count right now. Please try again in a moment.';
      }
      return 'Which university are you asking about? For example: "How many hostels are in KNUST?"';
    }

    if (includesAny(message, ['list universities', 'universities list', 'available universities'])) {
      const names = universities.map(u => u.name).join(', ');
      return `Here are the universities currently listed on HostelHub: ${names}. You can also ask about a specific university by name.`;
    }

    if (includesAny(message, ['active universities', 'universities available'])) {
      const active = universities.filter(u => u.status.toLowerCase() === 'active').map(u => u.name);
      return `Active universities on the platform: ${active.join(', ')}.`;
    }

    if (includesAny(message, ['coming soon', 'not active', 'launching'])) {
      const coming = universities.filter(u => u.status.toLowerCase().includes('coming'));
      if (!coming.length) {
        return 'There are no universities marked as coming soon right now.';
      }
      return `Coming soon: ${coming.map(u => u.name).join(', ')}.`;
    }

    const uni = extractUniversityFromMessage(message);
    if (uni) {
      const info = universityKnowledge[uni.code?.toLowerCase()] || universityKnowledge[uni.name?.toLowerCase()];
      const status = uni.status || 'Active';
      const lines = [
        `University: ${uni.fullName}`,
        `Status on HostelHub: ${status}`
      ];
      if (info?.location) lines.push(`Location: ${info.location}`);
      if (info?.established) lines.push(`Established: ${info.established}`);
      if (info?.programs) lines.push(`Popular programs: ${info.programs}`);
      if (info?.hostels) lines.push(`Hostels: ${info.hostels}`);
      lines.push('For academic details beyond this summary, it is best to check the university official website.');
      return lines.join('\n');
    }

    if (includesAny(message, ['hostel management', 'management system', 'hms'])) {
      return `A hostel management system typically helps with:\n- Room and bed inventory\n- Booking and occupancy tracking\n- Payment records and receipts\n- Tenant profiles and communication\n- Maintenance and issue tracking\n- Reporting and analytics\n\nIn HostelHub, managers can list hostels, manage availability, and handle bookings. If you are a property manager, ask me about listing steps or pricing strategy.`;
    }

    if (includesAny(message, ['publish', 'list my hostel', 'owner', 'landlord', 'manager', 'admin'])) {
      return `To list a hostel on HostelHub:\n1. Sign up or log in as a manager.\n2. Go to "Publish Your Property".\n3. Add hostel details (name, location, room types, amenities, price).\n4. Upload clear photos and set availability.\n5. Submit for review and publish.\n\nIf you want, tell me your university and I can suggest what details students usually look for.`;
    }

    if (includesAny(message, ['register', 'sign up', 'create account'])) {
      return `To register:\n1. Click "Sign Up" on the homepage.\n2. Fill in your details (name, email, phone, university).\n3. Verify your email if prompted and log in.\n\nIf you run into issues, tell me what step you are on.`;
    }

    if (includesAny(message, ['login', 'sign in'])) {
      return `To log in:\n1. Click "Login" on the homepage.\n2. Enter your email and password.\n3. Access your dashboard to view bookings or manage listings.\n\nIf you forgot your password, use the "Forgot Password" link on the login screen.`;
    }

    if (includesAny(message, ['book', 'booking', 'reserve', 'reservation', 'room'])) {
      return `Booking steps on HostelHub:\n1. Sign up or log in.\n2. Choose your university and browse hostels.\n3. Compare room types and amenities.\n4. Submit a booking request and complete payment if required.\n5. Track your booking status in your dashboard.\n\nShare your university and I can point you to available hostels.`;
    }

    if (includesAny(message, ['payment', 'pay', 'fees', 'price', 'cost'])) {
      return 'Pricing and payments depend on the hostel, room type, and availability. On HostelHub you can see pricing per listing before you book. If you share your university or hostel name, I can help you find current listings.';
    }

    if (includesAny(message, ['cancel', 'refund', 'refunds', 'cancellation'])) {
      return 'Cancellation and refund policies vary by hostel. Check the specific listing for its policy. If you tell me the hostel or university, I can guide you to the right place to review the policy.';
    }

    if (includesAny(message, ['check-in', 'check out', 'move in', 'move out'])) {
      return 'Check-in and check-out times are set by each hostel. You can find these details on the hostel listing or confirm with the manager after booking.';
    }

    if (includesAny(message, ['amenities', 'facilities', 'utilities', 'wifi', 'laundry'])) {
      return 'Amenities vary by hostel, but common options include WiFi, laundry, study areas, security, and utilities. The listing page shows exactly what is included. If you have a specific hostel in mind, share the name and I will help you verify.';
    }

    if (includesAny(message, ['support', 'help', 'contact'])) {
      return 'For support, you can use the Contact page or email support@hostelhub.com. If you tell me the issue, I can point you to the right steps first.';
    }

    return `I did not catch a specific topic. Tell me what you need help with, for example:\n- "I want a hostel near UCC"\n- "How do I list my hostel as a manager?"\n- "What amenities are common in KNUST hostels?"`;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    const userText = inputValue;

    const userMessage = {
      id: messages.length + 1,
      type: 'user',
      text: userText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    // Simulate typing delay and support async response
    setTimeout(async () => {
      const responseText = await getBotResponse(userText);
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
