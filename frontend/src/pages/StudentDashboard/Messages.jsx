import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../api/axiosConfig';

const Messages = ({ user: userProp }) => {
  const location = useLocation();
  const [user, setUser] = useState(userProp);
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      container.scrollTop = container.scrollHeight;
    } else {
      // Fallback to scrollIntoView if container ref not available
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Track scroll position to determine if we should auto-scroll
  const handleMessagesScroll = () => {
    if (messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      setShouldAutoScroll(isNearBottom);
    }
  };

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch messages and approved booking to get manager info
      const [messagesResponse, bookingResponse] = await Promise.allSettled([
        api.get('/messages'),
        api.get('/bookings/my-booking')
      ]);
      
      // Handle messages response
      let allMessages = [];
      if (messagesResponse.status === 'fulfilled') {
        const responseData = messagesResponse.value.data;
        console.log('Messages API response:', responseData);
        
        if (responseData?.success && responseData?.data) {
          // Handle paginated response
          allMessages = responseData.data.docs || responseData.data || [];
        } else if (responseData?.data) {
          allMessages = responseData.data.docs || responseData.data || [];
        } else if (Array.isArray(responseData)) {
          allMessages = responseData;
        } else if (responseData?.success === false) {
          console.error('Messages API returned error:', responseData.message);
        }
      } else {
        const error = messagesResponse.reason;
        console.error('Messages fetch failed:', error);
        console.error('Error response:', error.response?.data || error.message);
        
        // If it's a 500 error, show a user-friendly message
        if (error.response?.status === 500) {
          throw new Error('Server error: Unable to load messages. Please try again later.');
        } else if (error.response?.status === 401 || error.response?.status === 403) {
          throw new Error('Authentication error: Please log in again.');
        } else {
          // For other errors, continue with empty messages but log the error
          console.warn('Continuing with empty messages due to error');
        }
      }
      
      // Handle booking response
      let activeBooking = null;
      if (bookingResponse.status === 'fulfilled') {
        const bookingData = bookingResponse.value.data;
        console.log('Booking API response:', bookingData);
        activeBooking = bookingData?.data || bookingData || null;
      } else {
        const error = bookingResponse.reason;
        console.error('Booking fetch failed:', error);
        console.error('Error response:', error.response?.data);
        // Don't fail completely, continue without booking data
      }
      
      // Group messages by conversation
      const conversationMap = new Map();
      
      // Get current user ID - try from user state, booking, or localStorage
      let currentUserId = null;
      if (user && user._id) {
        currentUserId = typeof user._id === 'string' ? user._id : user._id?.toString();
      } else if (activeBooking?.student_id) {
        const studentId = activeBooking.student_id;
        currentUserId = typeof studentId === 'object' ? (studentId._id || studentId)?.toString() : studentId?.toString();
        // Set user from booking if not already set
        if (!user) {
          setUser(typeof studentId === 'object' ? studentId : { _id: studentId });
        }
      } else {
        // Try to get from localStorage
        const userData = localStorage.getItem('user');
        if (userData) {
          try {
            const parsedUser = JSON.parse(userData);
            if (parsedUser._id) {
              currentUserId = typeof parsedUser._id === 'string' ? parsedUser._id : parsedUser._id?.toString();
              if (!user) {
                setUser(parsedUser);
              }
            }
          } catch (e) {
            console.error('Error parsing user from localStorage:', e);
          }
        }
      }
      
      // If still no user ID, we can still show manager profile but can't process messages
      if (!currentUserId) {
        console.warn('No user ID available, showing manager profile only');
      }
      
      if (Array.isArray(allMessages) && allMessages.length > 0 && currentUserId) {
        allMessages.forEach(message => {
          try {
            if (!message || !message.sender_id || !message.receiver_id) {
              console.warn('Invalid message structure:', message);
              return;
            }

            // Safely get sender and receiver IDs (handle both string and object formats)
            const senderId = typeof message.sender_id === 'object' 
              ? (message.sender_id._id || message.sender_id) 
              : message.sender_id;
            const receiverId = typeof message.receiver_id === 'object'
              ? (message.receiver_id._id || message.receiver_id)
              : message.receiver_id;
            
            if (!senderId || !receiverId) {
              console.warn('Message missing sender or receiver ID:', message);
              return;
            }
            
            const senderIdStr = typeof senderId === 'string' ? senderId : senderId?.toString();

            // Determine the other participant (not the current student)
            const otherUser = senderIdStr === currentUserId ? message.receiver_id : message.sender_id;

            if (otherUser) {
              const otherUserId = typeof otherUser === 'object' 
                ? (otherUser._id || otherUser) 
                : otherUser;
              const convId = typeof otherUserId === 'string' ? otherUserId : otherUserId?.toString();

              if (convId && convId !== currentUserId) {
                if (!conversationMap.has(convId)) {
                  conversationMap.set(convId, {
                    otherUser: otherUser,
                    lastMessage: message,
                    unreadCount: 0,
                    messages: []
                  });
                }
              
                const conv = conversationMap.get(convId);
                conv.messages.push(message);

                // Update last message if this is more recent
                if (message.createdAt && conv.lastMessage.createdAt) {
                  if (new Date(message.createdAt) > new Date(conv.lastMessage.createdAt)) {
                    conv.lastMessage = message;
                  }
                }

                // Count unread messages from other user
                if (!message.is_read && senderIdStr !== currentUserId) {
                  conv.unreadCount++;
                }
              }
            }
          } catch (msgError) {
            console.error('Error processing message:', msgError, message);
          }
        });
      }

      // If student has an approved booking with a manager, ensure manager is in conversations
      let managerData = null;
      if (activeBooking && activeBooking.status === 'approved' && activeBooking.hostel_id?.manager) {
        const manager = activeBooking.hostel_id.manager;
        const managerId = typeof manager._id === 'string' ? manager._id : manager._id?.toString();
        
        // Store manager info for display
        managerData = {
          _id: managerId,
          name: manager.name || 'Hostel Manager',
          email: manager.email || '',
          contact: manager.contact || '',
          role: 'manager',
          profile_image: manager.profile_image
        };
        
        if (managerId && !conversationMap.has(managerId)) {
          // Create a conversation entry for the manager even if no messages yet
          conversationMap.set(managerId, {
            otherUser: {
              _id: managerId,
              name: manager.name || 'Hostel Manager',
              email: manager.email || '',
              role: 'manager',
              profile_image: manager.profile_image
            },
            lastMessage: { 
              createdAt: activeBooking.approval_date || activeBooking.createdAt || new Date(), 
              content: { text: 'Start a conversation with your hostel manager' } 
            },
            unreadCount: 0,
            messages: []
          });
        }
      } else if (activeBooking && activeBooking.status === 'approved') {
        // If booking is approved but manager info not loaded, try to fetch it
        if (activeBooking.hostel_id?.manager_id) {
          // Manager ID exists but not populated, we'll show a placeholder
          managerData = {
            _id: activeBooking.hostel_id.manager_id,
            name: 'Hostel Manager',
            email: '',
            role: 'manager'
          };
        }
      }
      
      // Manager data is stored in conversation, no need for separate state
      
      // Also set user from booking if not already set
      if (!user && activeBooking?.student_id) {
        setUser(activeBooking.student_id);
      }

      // Convert map to array and sort by last message time
      let conversationsList = Array.from(conversationMap.values());
      
      // Always include manager conversation if manager data exists
      if (managerData) {
        const managerId = typeof managerData._id === 'string' ? managerData._id : managerData._id?.toString();
        if (!conversationMap.has(managerId)) {
          conversationsList.push({
            otherUser: managerData,
            lastMessage: { 
              createdAt: new Date(), 
              content: { text: 'Start a conversation with your hostel manager' } 
            },
            unreadCount: 0,
            messages: []
          });
        }
      }
      
      // Filter and sort conversations - keep all conversations (including manager with no messages)
      conversationsList = conversationsList
        .filter(conv => {
          // Keep all conversations - they all have lastMessage
          return conv && conv.lastMessage;
        })
        .sort((a, b) => {
          const dateA = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt) : new Date(0);
          const dateB = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt) : new Date(0);
          return dateB - dateA;
        });
      
      console.log('Final conversations list:', conversationsList);
      setConversations(conversationsList);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      console.error('Error details:', error.response?.data || error.message);
      const errorMessage = error.response?.status === 500 
        ? 'Server error: Unable to load messages. Please try again later.'
        : error.response?.data?.message || error.message || 'Failed to load conversations';
      setError(errorMessage);
    } finally {
      // Always stop loading, even if there's an error
      setLoading(false);
    }
  }, [user]);

  const fetchMessages = useCallback(async (conversation) => {
    try {
      const otherUserId = typeof conversation.otherUser._id === 'string' 
        ? conversation.otherUser._id 
        : conversation.otherUser._id?.toString();
      const currentUserId = typeof user._id === 'string' ? user._id : user._id?.toString();
      
      // Create consistent chatRoom format (same for both student and manager)
      const ids = [currentUserId, otherUserId].sort();
      const chatRoom = `${ids[0]}_${ids[1]}`;
      
      // Fetch all messages and filter by chatRoom
      const response = await api.get('/messages');
      const allMessages = response.data?.data?.docs || response.data?.data || response.data || [];

      // Filter messages for this specific conversation - INCLUDE ALL messages between these two users
      // This ensures both manager and student see the same messages
      const conversationMessages = allMessages.filter(msg => {
        try {
          // Extract sender and receiver IDs - handle all possible formats
          let senderId = null;
          let receiverId = null;
          
          if (msg.sender_id) {
            if (typeof msg.sender_id === 'object') {
              senderId = (msg.sender_id._id || msg.sender_id.id || msg.sender_id)?.toString();
            } else {
              senderId = msg.sender_id?.toString();
            }
          }
          
          if (msg.receiver_id) {
            if (typeof msg.receiver_id === 'object') {
              receiverId = (msg.receiver_id._id || msg.receiver_id.id || msg.receiver_id)?.toString();
            } else {
              receiverId = msg.receiver_id?.toString();
            }
          }
          
          // Normalize IDs for comparison
          const normalizedCurrentUserId = currentUserId?.toString();
          const normalizedOtherUserId = otherUserId?.toString();
          
          // PRIMARY: Check if message is between these two users (regardless of direction)
          if (senderId && receiverId) {
            // Check if both IDs match the conversation participants (in any order)
            const msgIds = [senderId, receiverId].sort();
            const convIds = [normalizedCurrentUserId, normalizedOtherUserId].sort();
            
            // If sorted IDs match, this message belongs to this conversation
            if (msgIds[0] === convIds[0] && msgIds[1] === convIds[1]) {
              return true;
            }
          }
          
          // SECONDARY: Also check chatRoom format (for consistency)
          const msgChatRoom = msg.chat_room || msg.chatRoom;
          if (msgChatRoom && msgChatRoom === chatRoom) {
            return true;
          }
          
          // TERTIARY: Direct participant matching (fallback)
          if (senderId && receiverId) {
            const matches = (senderId === normalizedCurrentUserId && receiverId === normalizedOtherUserId) ||
                           (receiverId === normalizedCurrentUserId && senderId === normalizedOtherUserId);
            if (matches) {
              return true;
            }
          }
          
          return false;
        } catch (e) {
          console.error('Error filtering message:', e, msg);
          return false;
        }
      });

      // IMPORTANT: Also include all messages from the conversation object (from fetchConversations)
      // This ensures messages shown in preview are always included
      if (conversation.messages && conversation.messages.length > 0) {
        const existingMessageIds = new Set(conversationMessages.map(m => {
          const id = m._id || m.id;
          return id ? id.toString() : null;
        }).filter(Boolean));
        
        conversation.messages.forEach(storedMsg => {
          const storedMsgId = storedMsg._id || storedMsg.id;
          const storedMsgIdStr = storedMsgId ? storedMsgId.toString() : null;
          
          // Add message if it's not already in the list
          if (storedMsgIdStr && !existingMessageIds.has(storedMsgIdStr)) {
            // Verify it belongs to this conversation
            let storedSenderId = null;
            let storedReceiverId = null;
            
            if (storedMsg.sender_id) {
              if (typeof storedMsg.sender_id === 'object') {
                storedSenderId = (storedMsg.sender_id._id || storedMsg.sender_id.id || storedMsg.sender_id)?.toString();
              } else {
                storedSenderId = storedMsg.sender_id?.toString();
              }
            }
            
            if (storedMsg.receiver_id) {
              if (typeof storedMsg.receiver_id === 'object') {
                storedReceiverId = (storedMsg.receiver_id._id || storedMsg.receiver_id.id || storedMsg.receiver_id)?.toString();
              } else {
                storedReceiverId = storedMsg.receiver_id?.toString();
              }
            }
            
            const normalizedCurrentUserId = currentUserId?.toString();
            const normalizedOtherUserId = otherUserId?.toString();
            
            // Add if it matches this conversation
            if ((storedSenderId === normalizedCurrentUserId && storedReceiverId === normalizedOtherUserId) ||
                (storedReceiverId === normalizedCurrentUserId && storedSenderId === normalizedOtherUserId)) {
              conversationMessages.push(storedMsg);
              existingMessageIds.add(storedMsgIdStr);
            }
          }
        });
      }

      // Sort messages by creation time (oldest first - newest will be at bottom)
      conversationMessages.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.created_at || 0);
        const dateB = new Date(b.createdAt || b.created_at || 0);
        return dateA - dateB;
      });

      console.log('Student fetched conversation messages:', conversationMessages);
      console.log('Student ChatRoom used:', chatRoom);
      console.log('Total messages fetched:', allMessages.length);
      console.log('Filtered conversation messages:', conversationMessages.length);
      console.log('Current User ID:', currentUserId);
      console.log('Other User ID:', otherUserId);
      
      // Ensure we set messages even if empty (to clear previous conversation)
      setMessages(conversationMessages);
      return conversationMessages; // Return messages for use in handleConversationSelect
    } catch (error) {
      console.error('Error fetching messages:', error);
      console.error('Error details:', error.response?.data || error.message);
      setMessages([]);
      return []; // Return empty array on error
    }
  }, [user]);

  // useEffect hooks - must come after function definitions
  // Get user from localStorage if not provided as prop
  useEffect(() => {
    if (!user) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
        } catch (error) {
          console.error('Error parsing user data:', error);
          setLoading(false);
          setError('Failed to load user data');
        }
      } else {
        // Don't show error immediately, try to fetch booking to get manager info
        setLoading(true);
      }
    }
  }, [userProp, user]);

  useEffect(() => {
    // Always try to fetch conversations, even without user (will get user from booking)
    fetchConversations();
  }, [fetchConversations]);

  // Fetch messages when conversation is selected
  useEffect(() => {
    if (selectedConversation) {
      fetchMessages(selectedConversation);
    }
  }, [selectedConversation, fetchMessages]);

  // Auto-open conversation if navigated from MyBookings
  useEffect(() => {
    if (location.state?.openConversationWith && conversations.length > 0 && !selectedConversation) {
      const managerConversation = conversations.find(
        conv => conv.otherUser._id === location.state.openConversationWith
      );
      if (managerConversation) {
        setSelectedConversation(managerConversation);
        fetchMessages(managerConversation);
      } else {
        // Create a new conversation entry for the manager
        const managerConv = {
          otherUser: {
            _id: location.state.openConversationWith,
            name: location.state.managerName || 'Hostel Manager',
            role: 'manager',
            email: ''
          },
          lastMessage: { createdAt: new Date(), content: { text: '' } },
          unreadCount: 0,
          messages: []
        };
        setConversations(prev => [managerConv, ...prev]);
        setSelectedConversation(managerConv);
        fetchMessages(managerConv);
      }
    }
  }, [location.state, conversations, selectedConversation, fetchMessages]);

  // Smart scroll - only scroll if user is near bottom or just sent a message
  useEffect(() => {
    if (shouldAutoScroll && messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      
      if (isNearBottom || messages.length === 0) {
        scrollToBottom();
      }
    }
  }, [messages, shouldAutoScroll]);

  // Listen for profile updates to refresh conversations and messages
  useEffect(() => {
    const handleProfileUpdate = () => {
      // Refresh conversations to get updated names
      if (user) {
        fetchConversations();
      }
      // If a conversation is selected, refresh messages too
      if (selectedConversation) {
        fetchMessages(selectedConversation);
      }
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('userUpdated', handleProfileUpdate);

    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('userUpdated', handleProfileUpdate);
    };
  }, [user, selectedConversation, fetchConversations, fetchMessages]);

  const handleConversationSelect = (conversation) => {
    setSelectedConversation(conversation);
  };

  const handleDeleteClick = (conversation) => {
    setConversationToDelete(conversation);
    setShowDeleteModal(true);
  };

  const handleDeleteConversation = async () => {
    if (!conversationToDelete) return;

    try {
      setDeleting(true);
      const otherUserId = typeof conversationToDelete.otherUser._id === 'string' 
        ? conversationToDelete.otherUser._id 
        : conversationToDelete.otherUser._id?.toString();
      const currentUserId = typeof user._id === 'string' ? user._id : user._id?.toString();
      
      // Create consistent chatRoom format
      const ids = [currentUserId, otherUserId].sort();
      const chatRoom = `${ids[0]}_${ids[1]}`;
      
      // Delete conversation
      await api.delete(`/messages/conversation/${chatRoom}`);
      
      // Remove conversation from list
      setConversations(prev => prev.filter(conv => conv.otherUser._id !== conversationToDelete.otherUser._id));
      
      // Clear selected conversation and messages if it was the deleted one
      if (selectedConversation?.otherUser._id === conversationToDelete.otherUser._id) {
        setSelectedConversation(null);
        setMessages([]);
      }

      // Close modal and reset state
      setShowDeleteModal(false);
      setConversationToDelete(null);
    } catch (error) {
      console.error('Error deleting conversation:', error);
      alert('Failed to delete conversation: ' + (error.response?.data?.message || error.message));
    } finally {
      setDeleting(false);
    }
  };


  // Mark messages as read when conversation is opened
  useEffect(() => {
    if (selectedConversation && user && selectedConversation.otherUser && messages.length > 0) {
      const markAsRead = async () => {
        try {
          const otherUserId = typeof selectedConversation.otherUser._id === 'string' 
            ? selectedConversation.otherUser._id 
            : selectedConversation.otherUser._id?.toString();
          const currentUserId = typeof user._id === 'string' ? user._id : user._id?.toString();
          
          // Get chatRoom from existing messages if available, otherwise construct it
          let chatRoom = null;
          if (messages.length > 0 && messages[0].chat_room) {
            chatRoom = messages[0].chat_room;
          } else {
            // Create consistent chatRoom format
            const ids = [currentUserId, otherUserId].sort();
            chatRoom = `${ids[0]}_${ids[1]}`;
          }
          
          // Mark messages as read
          await api.put(`/messages/${chatRoom}/read`);
          
          // Update local state to mark messages as read
          setMessages(prev => prev.map(msg => ({ ...msg, is_read: true })));
          
          // Update conversation unread count
          setConversations(prev => prev.map(conv => {
            if (conv.otherUser._id === selectedConversation.otherUser._id) {
              return { ...conv, unreadCount: 0 };
            }
            return conv;
          }));
        } catch (error) {
          console.error('Error marking messages as read:', error);
        }
      };
      
      markAsRead();
    }
  }, [selectedConversation, messages, user]);
  

  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);

  const sendViaWhatsApp = async () => {
    if (!newMessage.trim() || !selectedConversation || sendingWhatsApp || !user) return;

    const receiverId = typeof selectedConversation.otherUser._id === 'string' 
      ? selectedConversation.otherUser._id 
      : selectedConversation.otherUser._id?.toString();

    if (!receiverId) {
      alert('Cannot send WhatsApp message: Receiver information not available');
      return;
    }

    try {
      setSendingWhatsApp(true);
      
      // Option 1: Send directly via API (if configured)
      try {
        const response = await api.post('/whatsapp/send', {
          receiver_id: receiverId,
          message: newMessage.trim()
        });

        if (response.data.success) {
          alert('Message sent via WhatsApp successfully!');
          setNewMessage('');
        }
      } catch (apiError) {
        // If API fails, fallback to opening WhatsApp link
        console.log('WhatsApp API not available, using fallback link');
        
        // Option 2: Generate WhatsApp link and open it
        const linkResponse = await api.get('/whatsapp/link', {
          params: {
            receiver_id: receiverId,
            message: newMessage.trim()
          }
        });

        if (linkResponse.data.success) {
          window.open(linkResponse.data.data.link, '_blank');
          setNewMessage('');
        } else {
          throw new Error('Failed to generate WhatsApp link');
        }
      }
    } catch (error) {
      console.error('Error sending via WhatsApp:', error);
      alert('Failed to send via WhatsApp: ' + (error.response?.data?.message || error.message || 'Unknown error'));
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation || sending || !user) return;

    const receiverId = typeof selectedConversation.otherUser._id === 'string' 
      ? selectedConversation.otherUser._id 
      : selectedConversation.otherUser._id?.toString();
    const senderId = typeof user._id === 'string' ? user._id : user._id?.toString();

    // Create consistent chatRoom format (same for both student and manager)
    // Sort IDs to ensure consistent format regardless of who sends first
    const ids = [senderId, receiverId].sort();
    const chatRoom = `${ids[0]}_${ids[1]}`;
    
    const messageData = {
      receiver_id: receiverId,
      chat_room: chatRoom,
      message_type: 'text',
      content: {
        text: newMessage.trim()
      }
    };

    try {
      setSending(true);
      const response = await api.post('/messages', messageData);

      if (response.data.success) {
        const sentMessage = response.data.data;
        // Format the sent message to match expected structure
        const formattedMessage = {
          ...sentMessage,
          createdAt: sentMessage.createdAt || sentMessage.created_at || new Date().toISOString(),
          content: sentMessage.content || { text: newMessage.trim() }
        };
        
        // Add message to local state immediately for instant UI update
        setMessages(prev => {
          const updated = [...prev, formattedMessage];
          // Sort to maintain order (oldest first, newest at bottom)
          updated.sort((a, b) => {
            const dateA = new Date(a.createdAt || a.created_at || 0);
            const dateB = new Date(b.createdAt || b.created_at || 0);
            return dateA - dateB;
          });
          return updated;
        });
        setNewMessage('');

        // Force scroll to bottom after sending (user just sent a message)
        setShouldAutoScroll(true);
        setTimeout(() => {
          scrollToBottom();
        }, 100);

        // Refresh conversations to update last message
        await fetchConversations();
        
        // Refresh messages to ensure consistency with backend (but don't lose the one we just added)
        if (selectedConversation) {
          const refreshedMessages = await fetchMessages(selectedConversation);
          // Ensure our sent message is included
          if (refreshedMessages && !refreshedMessages.find(m => m._id === formattedMessage._id)) {
            setMessages(prev => {
              const combined = [...prev, formattedMessage];
              combined.sort((a, b) => {
                const dateA = new Date(a.createdAt || a.created_at || 0);
                const dateB = new Date(b.createdAt || b.created_at || 0);
                return dateA - dateB;
              });
              return combined;
            });
          }
        }
      } else {
        throw new Error(response.data.message || 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      console.error('Error details:', error.response?.data || error.message);
      alert('Failed to send message: ' + (error.response?.data?.message || error.message || 'Unknown error'));
    } finally {
      setSending(false);
    }
  };

  const formatMessageTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const formatDateHeader = (date1, date2) => {
    if (!date2) return true;
    const d1 = new Date(date1).setHours(0, 0, 0, 0);
    const d2 = new Date(date2).setHours(0, 0, 0, 0);
    return d1 !== d2;
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.charAt(0).toUpperCase();
  };

  const filteredConversations = conversations.filter(conv =>
    conv.otherUser.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (conv.otherUser.email && conv.otherUser.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button onClick={fetchConversations} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">💬 Messages & Communication</h2>
          <p className="text-gray-600 mt-1">Chat with hostel management and staff</p>
        </div>
        <button
          onClick={fetchConversations}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg shadow-md p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{conversations.length}</div>
              <div className="text-sm opacity-90">Active Conversations</div>
            </div>
            <svg className="h-8 w-8 opacity-80" fill="currentColor" viewBox="0 0 24 24">
              <path d="M21 6H3V4h18v2zm0 5H3V9h18v2zm0 5H3v-2h18v2zm0 4H3v-2h18v2z"/>
            </svg>
          </div>
        </div>
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg shadow-md p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">
                {conversations.filter(c => c.unreadCount > 0).length}
              </div>
              <div className="text-sm opacity-90">Unread Chats</div>
            </div>
            <svg className="h-8 w-8 opacity-80" fill="currentColor" viewBox="0 0 24 24">
              <path d="M21.99 4c0-1.1-.89-2-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/>
            </svg>
          </div>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg shadow-md p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{messages.length}</div>
              <div className="text-sm opacity-90">Total Messages</div>
            </div>
            <svg className="h-8 w-8 opacity-80" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
            </svg>
          </div>
        </div>
        </div>

      {/* Main Chat Interface */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        <div className="flex h-[600px] max-h-[calc(100vh-300px)]">
          {/* Conversations List */}
          <div className="w-full md:w-1/3 border-r border-gray-200 flex flex-col">
            {/* Search Bar */}
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
        </div>
      </div>

          {/* Conversations List */}
            <div className="flex-1 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center">
                  <svg className="mx-auto h-16 w-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <h3 className="text-lg font-semibold text-gray-900">No conversations yet</h3>
                  <p className="text-gray-600 mt-1 text-sm">
                    {searchQuery 
                      ? 'No conversations found matching your search.' 
                      : 'No messages yet. Conversations will appear here when you receive or send messages.'}
                  </p>
                  {!searchQuery && (
                    <div className="mt-4 text-sm text-gray-500">
                      <p>💡 <strong>Tip:</strong> Contact your hostel manager or staff for assistance.</p>
            </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {filteredConversations.map((conversation) => (
                    <div
                      key={conversation.otherUser._id}
                      className={`w-full p-4 hover:bg-gray-50 transition duration-200 ${
                        selectedConversation?.otherUser._id === conversation.otherUser._id 
                          ? 'bg-blue-50 border-r-4 border-blue-500' 
                          : ''
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => handleConversationSelect(conversation)}
                          className="flex-1 flex items-center space-x-3 text-left min-w-0"
                        >
                          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-md">
                            <span className="text-lg font-bold text-white">
                              {getInitials(conversation.otherUser.name)}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-semibold text-gray-900 truncate">
                                {conversation.otherUser.role === 'manager' ? 'Hostel Manager' : conversation.otherUser.name}
                              </p>
                              <span className="text-xs text-gray-500">
                                {formatMessageTime(conversation.lastMessage.createdAt)}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 truncate">
                              {conversation.lastMessage.content?.text || 'No message preview'}
                            </p>
                          </div>
                          {conversation.unreadCount > 0 && (
                            <div className="ml-2 flex-shrink-0">
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-blue-600 text-white text-xs font-bold">
                                {conversation.unreadCount}
                              </span>
                            </div>
                          )}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClick(conversation);
                          }}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors flex-shrink-0"
                          title="Delete conversation"
                        >
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Chat Area */}
          <div className="hidden md:flex md:flex-1 md:flex-col">
            {selectedConversation ? (
              <>
                {/* Chat Header */}
                <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-md">
                        <span className="text-base font-bold text-white">
                          {getInitials(selectedConversation.otherUser.name)}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {selectedConversation.otherUser.role === 'manager' ? 'Hostel Manager' : selectedConversation.otherUser.name}
                        </p>
                        <p className="text-xs text-gray-600">{selectedConversation.otherUser.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleDeleteClick(selectedConversation)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete conversation"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                      <span className="text-xs text-gray-600">Active</span>
                    </div>
                  </div>
                </div>

                {/* Messages */}
                <div 
                  ref={messagesContainerRef}
                  className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50"
                  onScroll={handleMessagesScroll}
                  style={{ overscrollBehavior: 'contain' }}
                >
                  {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <h3 className="text-sm font-medium text-gray-900">No messages yet</h3>
                        <p className="text-sm text-gray-500 mt-1">Start a conversation!</p>
                      </div>
                    </div>
                  ) : (
                    messages.map((message, index) => {
                      // Determine if message is from student (LEFT/white) or manager (RIGHT/blue)
                      // Same alignment as manager portal: Student messages LEFT, Manager messages RIGHT
                      let senderId = null;
                      if (message.sender_id) {
                        if (typeof message.sender_id === 'object') {
                          senderId = (message.sender_id._id || message.sender_id.id || message.sender_id)?.toString();
                        } else {
                          senderId = message.sender_id?.toString();
                        }
                      }
                      
                      // Also check sender field if sender_id is not available
                      if (!senderId && message.sender) {
                        if (typeof message.sender === 'object') {
                          senderId = (message.sender._id || message.sender.id || message.sender)?.toString();
                        } else {
                          senderId = message.sender?.toString();
                        }
                      }
                      
                      const currentUserId = typeof user._id === 'string' ? user._id : user._id?.toString();
                      const otherUserId = selectedConversation?.otherUser?._id 
                        ? (typeof selectedConversation.otherUser._id === 'string' 
                            ? selectedConversation.otherUser._id 
                            : selectedConversation.otherUser._id?.toString())
                        : null;
                      
                      // Determine if message is from student (LEFT/white) or manager (RIGHT/blue)
                      let isStudent = false;
                      
                      // Method 1: Check if sender_id matches student
                      if (senderId && currentUserId) {
                        isStudent = senderId.toString() === currentUserId.toString();
                      }
                      
                      // Method 2: If sender check fails, check receiver_id
                      // If receiver is manager, then sender must be student
                      if (!isStudent && otherUserId) {
                        let receiverId = null;
                        if (message.receiver_id) {
                          if (typeof message.receiver_id === 'object') {
                            receiverId = (message.receiver_id._id || message.receiver_id.id || message.receiver_id)?.toString();
                          } else {
                            receiverId = message.receiver_id?.toString();
                          }
                        }
                        if (receiverId && receiverId.toString() === otherUserId.toString()) {
                          isStudent = true; // Receiver is manager, so sender is student
                        }
                      }
                      
                      // Method 3: If sender is manager, then it's NOT from student
                      if (isStudent && senderId && otherUserId) {
                        if (senderId.toString() === otherUserId.toString()) {
                          isStudent = false; // Explicitly set to false for manager messages
                        }
                      }
                      
                      // Get message timestamp
                      const messageDate = message.createdAt || message.created_at || message.timestamp;
                      const prevMessageDate = messages[index - 1]?.createdAt || messages[index - 1]?.created_at || messages[index - 1]?.timestamp;
                      const showDate = formatDateHeader(messageDate, prevMessageDate);
                      
                      // Get message content
                      const messageText = message.content?.text || message.content || message.message || message.text || '';
                      
                      return (
                        <React.Fragment key={message._id || message.id || index}>
                          {showDate && (
                            <div className="flex items-center justify-center my-4">
                              <div className="text-xs text-gray-500 bg-gray-200 px-3 py-1 rounded-full">
                                {formatMessageTime(messageDate)}
                              </div>
                            </div>
                          )}
                          {/* Student messages on LEFT (white), Manager messages on RIGHT (blue) - same as manager portal */}
                          <div className={`flex ${isStudent ? 'justify-start' : 'justify-end'}`}>
                            <div className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl ${
                              isStudent
                                ? 'bg-white text-gray-900 shadow-md border border-gray-200'
                                : 'bg-gradient-to-br from-blue-600 to-blue-700 text-white'
                            }`}>
                              <p className="text-sm whitespace-pre-wrap break-words">{messageText}</p>
                              <p className={`text-xs mt-2 ${
                                isStudent ? 'text-gray-500' : 'text-blue-100'
                              }`}>
                                {formatMessageTime(messageDate)}
                              </p>
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} style={{ height: '1px' }} />
                </div>

                {/* Message Input */}
                <div className="p-4 border-t border-gray-200 bg-white">
                  <form onSubmit={sendMessage} className="flex space-x-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={sendViaWhatsApp}
                      disabled={!newMessage.trim() || sendingWhatsApp}
                      title="Send via WhatsApp"
                      className="px-4 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105"
                    >
                      {sendingWhatsApp ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      ) : (
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                        </svg>
                      )}
                    </button>
                    <button
                      type="submit"
                      disabled={!newMessage.trim() || sending}
                      className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 font-medium"
                    >
                      {sending ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      ) : (
                        'Send'
                      )}
                    </button>
                  </form>
                  <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                    <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                    </svg>
                    Click the WhatsApp icon to send via WhatsApp, or use Send for in-app messaging
                  </p>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500 bg-gray-50">
                <div className="text-center">
                  <svg className="mx-auto h-16 w-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                  </svg>
                  <h3 className="mt-2 text-lg font-medium text-gray-900">Select a conversation</h3>
                  <p className="mt-1 text-sm text-gray-500">Choose a conversation from the list to start chatting</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && conversationToDelete && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowDeleteModal(false);
              setConversationToDelete(null);
            }
          }}
        >
          <div 
            className="bg-white rounded-xl shadow-2xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0">
                  <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-medium text-gray-900">Delete Conversation</h3>
                </div>
              </div>

              {/* Content */}
              <div className="mb-6">
                <p className="text-sm text-gray-700 mb-2">
                  Are you sure you want to delete this conversation?
                </p>
                {conversationToDelete.otherUser?.name && (
                  <p className="text-sm text-gray-600 mb-4">
                    Conversation with <strong>{conversationToDelete.otherUser.role === 'manager' ? 'Hostel Manager' : conversationToDelete.otherUser.name}</strong> will be permanently removed.
                  </p>
                )}
                <p className="text-xs text-red-600 font-medium">This action cannot be undone.</p>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setConversationToDelete(null);
                  }}
                  disabled={deleting}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConversation}
                  disabled={deleting}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center gap-2"
                >
                  {deleting && (
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
