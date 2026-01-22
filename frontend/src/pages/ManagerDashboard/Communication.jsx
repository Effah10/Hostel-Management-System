import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../../api/axiosConfig';

const Communication = ({ user, hostel }) => {
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [searchStudentQuery, setSearchStudentQuery] = useState('');

  const normalizeId = (value) => {
    if (!value) return null;
    if (typeof value === 'string') return value;
    const id = value._id || value.id;
    return id ? id.toString() : null;
  };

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

      // Fetch messages, approved bookings, and admins
      const [messagesResponse, bookingsResponse, usersResponse] = await Promise.allSettled([
        api.get('/messages'),
        api.get('/bookings?status=approved'),
        api.get('/auth/users')
      ]);

      const allMessages = messagesResponse.status === 'fulfilled'
        ? (messagesResponse.value.data.data?.docs || messagesResponse.value.data.data || [])
        : [];

      const bookings = bookingsResponse.status === 'fulfilled'
        ? (bookingsResponse.value.data.data?.docs || bookingsResponse.value.data.data || [])
        : [];
      
      const allUsers = usersResponse.status === 'fulfilled'
        ? (usersResponse.value.data.data?.docs || usersResponse.value.data.data || usersResponse.value.data || [])
        : [];
      const admins = allUsers.filter((u) => u.role === 'admin');
      
      const managerId = normalizeId(user);

      // Extract unique conversations (students who messaged this manager)
      const conversationMap = new Map();
      
      allMessages.forEach(message => {
        try {
          // Skip deleted messages - don't include them in conversations
          if (message.deleted === true || message.is_deleted === true || message.deleted_at) {
            return;
          }
          
          // Extract sender and receiver IDs properly
          const senderId = typeof message.sender_id === 'object' 
            ? (message.sender_id._id || message.sender_id.id || message.sender_id)?.toString()
            : message.sender_id?.toString();
          // Determine the other participant (not the current manager)
          const otherUser = senderId === managerId ? message.receiver_id : message.sender_id;
          const studentObj = typeof otherUser === 'object'
            ? otherUser
            : { _id: otherUser, name: 'Student', email: '' };
          
          if (studentObj && (studentObj.role === 'student' || studentObj.role === 'admin' || !studentObj.role)) {
            const convId = typeof studentObj._id === 'string' 
              ? studentObj._id 
              : (studentObj._id || studentObj.id || studentObj)?.toString();
            
            if (convId && convId !== managerId) {
              if (!conversationMap.has(convId)) {
                conversationMap.set(convId, {
                  student: studentObj,
                  lastMessage: message,
                  lastTwoMessages: [], // Store last 2 messages from student
                  unreadCount: 0,
                  messages: [],
                  hasNonDeletedMessages: false
                });
              }
              
              const conv = conversationMap.get(convId);
              if (!conv.student || !conv.student._id) {
                conv.student = studentObj;
              }
              conv.messages.push(message);
              conv.hasNonDeletedMessages = true; // Mark that this conversation has non-deleted messages
              
              // Update last message if this is more recent
              const msgDate = new Date(message.createdAt || message.created_at || 0);
              const lastMsgDate = new Date(conv.lastMessage.createdAt || conv.lastMessage.created_at || 0);
              if (msgDate > lastMsgDate) {
                conv.lastMessage = message;
              }
              
              // Store last 2 messages from student (for preview)
              // Only include messages from student (not manager)
              if (senderId !== managerId) {
                if (!conv.lastTwoMessages) {
                  conv.lastTwoMessages = [];
                }
                // Add message if it's from student
                conv.lastTwoMessages.push(message);
                // Sort by date (newest first) and keep only last 2
                conv.lastTwoMessages.sort((a, b) => {
                  const dateA = new Date(a.createdAt || a.created_at || 0);
                  const dateB = new Date(b.createdAt || b.created_at || 0);
                  return dateB - dateA; // Newest first
                });
                // Keep only last 2 messages (newest 2)
                conv.lastTwoMessages = conv.lastTwoMessages.slice(0, 2);
                // Reverse for display (oldest first, then newest) - actually keep newest first for preview
              }
              
              // Count unread messages from student (only non-deleted messages)
              // Double-check message is not deleted before counting
              if (!message.deleted && 
                  !message.is_deleted && 
                  !message.deleted_at &&
                  !message.is_read && 
                  senderId !== managerId) {
                conv.unreadCount++;
              }
            }
          }
        } catch (e) {
          console.error('Error processing message in fetchConversations:', e, message);
        }
      });

      // Add students with approved bookings who haven't messaged yet
      // BUT: Don't add if they were recently deleted
      const deletedConversations = JSON.parse(sessionStorage.getItem('deletedConversations') || '[]');
      
      bookings.forEach(booking => {
        if (booking.student_id && booking.student_id._id) {
          const studentId = booking.student_id._id;
          const studentIdStr = typeof studentId === 'string' ? studentId : studentId?.toString();
          
          // Skip if this student's conversation was recently deleted
          if (deletedConversations.includes(studentIdStr)) {
            return;
          }
          
          const existingConv = conversationMap.get(studentIdStr);
          
          if (!existingConv) {
            // No conversation exists - create a new one for students with approved bookings
            conversationMap.set(studentIdStr, {
              student: booking.student_id,
              lastMessage: {
                createdAt: booking.approval_date || booking.createdAt || new Date(),
                content: { text: 'Student with approved booking - Start a conversation' }
              },
              unreadCount: 0,
              messages: [],
              hasNonDeletedMessages: false
            });
          } else if (!existingConv.hasNonDeletedMessages && existingConv.messages.length > 0) {
            // If conversation exists but has no non-deleted messages (all were deleted),
            // remove it from the map so it doesn't appear
            conversationMap.delete(studentIdStr);
            // Mark as deleted to prevent re-adding
            if (!deletedConversations.includes(studentIdStr)) {
              deletedConversations.push(studentIdStr);
              sessionStorage.setItem('deletedConversations', JSON.stringify(deletedConversations));
            }
          }
          // If existingConv.hasNonDeletedMessages is true, keep the existing conversation
        }
      });

      // Add admin contacts if not present
      admins.forEach((admin) => {
        const adminId = normalizeId(admin);
        if (!adminId || adminId === managerId) return;
        if (deletedConversations.includes(adminId)) return;
        if (!conversationMap.has(adminId)) {
          conversationMap.set(adminId, {
            student: admin,
            lastMessage: {
              createdAt: new Date(),
              content: { text: 'Admin support - Start a conversation' }
            },
            unreadCount: 0,
            messages: [],
            hasNonDeletedMessages: false
          });
        }
      });
      
      // Convert map to array, filter out conversations that have messages but all are deleted
      const conversationsList = Array.from(conversationMap.values())
        .filter(conv => {
          // Exclude conversations that have messages but all are deleted
          if (conv.messages.length > 0 && !conv.hasNonDeletedMessages) {
            return false;
          }
          // Keep conversations with non-deleted messages OR new conversations from bookings
          return true;
        });
      
      conversationsList.sort((a, b) => 
        new Date(b.lastMessage.createdAt || b.lastMessage.created_at || 0) - 
        new Date(a.lastMessage.createdAt || a.lastMessage.created_at || 0)
      );

      setConversations(conversationsList);
    } catch (err) {
      console.error('Error fetching conversations:', err);
      setError('Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchMessages = useCallback(async (conversation) => {
    try {
      // If this is a new conversation (fresh start), don't fetch old messages
      if (conversation.isNewConversation) {
        setMessages([]);
        return;
      }

      const studentId = normalizeId(conversation.student);
      const managerId = normalizeId(user);
      
      // Create consistent chatRoom format (same for both student and manager)
      const ids = [managerId, studentId].sort();
      const chatRoom = `${ids[0]}_${ids[1]}`;
      
      // Fetch all messages and filter by chatRoom
      const response = await api.get('/messages');
      const allMessages = response.data?.data?.docs || response.data?.data || response.data || [];

      // Filter messages for this specific conversation - EXCLUDE DELETED MESSAGES
      // INCLUDE ALL messages between these two users
      const conversationMessages = allMessages.filter(msg => {
        // Skip deleted messages - these should never be shown
        // Check multiple forms of deleted flag
        if (msg.deleted === true || msg.deleted === 'true' || 
            msg.is_deleted === true || msg.is_deleted === 'true' ||
            (msg.deleted_at && msg.deleted_at !== null)) {
          return false;
        }
        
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
          const normalizedManagerId = managerId?.toString();
          const normalizedStudentId = studentId?.toString();
          
          // PRIMARY: Check if message is between these two users (regardless of direction)
          if (senderId && receiverId) {
            // Check if both IDs match the conversation participants (in any order)
            const msgIds = [senderId, receiverId].sort();
            const convIds = [normalizedManagerId, normalizedStudentId].sort();
            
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
            const matches = (senderId === normalizedManagerId && receiverId === normalizedStudentId) ||
                           (receiverId === normalizedManagerId && senderId === normalizedStudentId);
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
      // BUT: Skip deleted messages and only add non-deleted ones
      if (conversation.messages && conversation.messages.length > 0) {
        const existingMessageIds = new Set(conversationMessages.map(m => {
          const id = m._id || m.id;
          return id ? id.toString() : null;
        }).filter(Boolean));
        
        conversation.messages.forEach(storedMsg => {
          // Skip deleted messages
          if (storedMsg.deleted === true || storedMsg.is_deleted === true || storedMsg.deleted_at) {
            return;
          }
          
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
            
            const normalizedManagerId = managerId?.toString();
            const normalizedStudentId = studentId?.toString();
            
            // Add if it matches this conversation
            if ((storedSenderId === normalizedManagerId && storedReceiverId === normalizedStudentId) ||
                (storedReceiverId === normalizedManagerId && storedSenderId === normalizedStudentId)) {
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
      
      console.log('Manager fetched conversation messages:', conversationMessages);
      console.log('Manager ChatRoom used:', chatRoom);
      console.log('Total messages fetched:', allMessages.length);
      console.log('Filtered conversation messages:', conversationMessages.length);
      console.log('Manager ID:', managerId);
      console.log('Student ID:', studentId);
      
      // If no messages found but conversation has unread count, log warning
      if (conversationMessages.length === 0 && conversation.unreadCount > 0) {
        console.warn('Conversation has unread count but no messages found. This may indicate deleted messages.');
        // Reset unread count if no messages exist
        setConversations(prev => prev.map(conv => {
          const convStudentId = typeof conv.student._id === 'string' 
            ? conv.student._id 
            : (conv.student._id || conv.student.id)?.toString();
          if (convStudentId === studentId) {
            return { ...conv, unreadCount: 0 };
          }
          return conv;
        }));
      }
      
      // Mark messages as read when they're fetched and displayed
      const hasUnreadMessages = conversationMessages.some(msg => {
        const msgSenderId = typeof msg.sender_id === 'object' 
          ? (msg.sender_id._id || msg.sender_id.id)?.toString()
          : msg.sender_id?.toString();
        return !msg.is_read && msgSenderId !== managerId;
      });
      
      if (hasUnreadMessages) {
        try {
          // Mark all unread messages in this conversation as read
          await api.put(`/messages/${chatRoom}/read`);
          
          // Update messages to mark them as read locally
          conversationMessages.forEach(msg => {
            const msgSenderId = typeof msg.sender_id === 'object' 
              ? (msg.sender_id._id || msg.sender_id.id)?.toString()
              : msg.sender_id?.toString();
            if (!msg.is_read && msgSenderId !== managerId) {
              msg.is_read = true;
              msg.read_at = new Date();
            }
          });
          
          // Update unread count in conversations list
          setConversations(prev => prev.map(conv => {
            const convStudentId = typeof conv.student._id === 'string' 
              ? conv.student._id 
              : (conv.student._id || conv.student.id)?.toString();
            if (convStudentId === studentId) {
              return { ...conv, unreadCount: 0 };
            }
            return conv;
          }));
        } catch (error) {
          console.error('Error marking messages as read:', error);
          // Continue even if marking as read fails
        }
      }
      
      // Ensure we set messages even if empty (to clear previous conversation)
      setMessages(conversationMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      setMessages([]);
    }
  }, [user]);

  // useEffect hooks - must come after function definitions
  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Listen for profile updates to refresh conversations (so student names update)
  useEffect(() => {
    const handleProfileUpdate = () => {
      fetchConversations(); // Refresh conversations to get updated student names
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('userUpdated', handleProfileUpdate);

    return () => {
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('userUpdated', handleProfileUpdate);
    };
  }, [fetchConversations]);

  // Listen for selectStudentConversation event (from Issues page)
  useEffect(() => {
    const handleSelectStudent = async (event) => {
      const { studentId, student: studentData } = event.detail;
      if (!studentId) return;

      // Find the conversation for this student
      const conversation = conversations.find(conv => {
        const convStudentId = typeof conv.student._id === 'string' 
          ? conv.student._id 
          : (conv.student._id || conv.student.id)?.toString();
        return convStudentId === studentId.toString();
      });

      if (conversation) {
        setSelectedConversation(conversation);
        await fetchMessages(conversation);
      } else {
        // If conversation doesn't exist yet, create a temporary one
        // Use student data from event if available, otherwise create minimal object
        const tempConversation = {
          student: studentData || {
            _id: studentId,
            name: 'Student',
            email: ''
          },
          lastMessage: {
            createdAt: new Date(),
            content: { text: 'Start a conversation' }
          },
          unreadCount: 0,
          messages: []
        };
        setSelectedConversation(tempConversation);
        setMessages([]);
      }
    };

    window.addEventListener('selectStudentConversation', handleSelectStudent);
    return () => {
      window.removeEventListener('selectStudentConversation', handleSelectStudent);
    };
  }, [conversations, fetchMessages]);

  useEffect(() => {
    if (selectedConversation) {
      setShouldAutoScroll(true); // Auto-scroll when opening a conversation
      fetchMessages(selectedConversation);
    }
  }, [selectedConversation, fetchMessages]);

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

  const handleConversationSelect = async (conversation) => {
    setSelectedConversation(conversation);
    
    // Mark messages as read when conversation is opened
    if (conversation.unreadCount > 0) {
      try {
        const studentId = normalizeId(conversation.student);
        const managerId = normalizeId(user);
        
        // Create consistent chatRoom format
        const ids = [managerId, studentId].sort();
        const chatRoom = `${ids[0]}_${ids[1]}`;
        
        // Mark all messages in this conversation as read
        await api.put(`/messages/${chatRoom}/read`);
        
        // Update unread count immediately in UI
        setConversations(prev => prev.map(conv => {
          const convStudentId = typeof conv.student._id === 'string' 
            ? conv.student._id 
            : (conv.student._id || conv.student.id)?.toString();
          if (convStudentId === studentId) {
            return { ...conv, unreadCount: 0 };
          }
          return conv;
        }));
        
        // Also update selected conversation
        setSelectedConversation(prev => prev ? { ...prev, unreadCount: 0 } : null);
        
        // Refresh conversations to sync with backend
        await fetchConversations();
      } catch (error) {
        console.error('Error marking messages as read:', error);
        // Don't show error to user, just log it
      }
    }
  };

  const handleDeleteClick = (conversation) => {
    setConversationToDelete(conversation);
    setShowDeleteModal(true);
  };

  const handleDeleteConversation = async () => {
    if (!conversationToDelete) return;

    try {
      setDeleting(true);
      const studentId = normalizeId(conversationToDelete.student);
      const managerId = normalizeId(user);
      
      // Create consistent chatRoom format
      const ids = [managerId, studentId].sort();
      const chatRoom = `${ids[0]}_${ids[1]}`;
      
      // Store deleted conversation ID in sessionStorage to prevent re-adding
      const deletedConversations = JSON.parse(sessionStorage.getItem('deletedConversations') || '[]');
      if (!deletedConversations.includes(studentId)) {
        deletedConversations.push(studentId);
        sessionStorage.setItem('deletedConversations', JSON.stringify(deletedConversations));
      }
      
      // Remove conversation from UI immediately (optimistic update)
      const deletedStudentId = studentId;
      setConversations(prev => prev.filter(conv => {
        const convStudentId = typeof conv.student._id === 'string' 
          ? conv.student._id 
          : (conv.student._id || conv.student.id)?.toString();
        return convStudentId !== deletedStudentId;
      }));
      
      // Clear selected conversation and messages if it was the deleted one
      const selectedStudentId = selectedConversation?.student
        ? normalizeId(selectedConversation.student)
        : null;
      
      if (selectedStudentId === studentId) {
        setSelectedConversation(null);
        setMessages([]);
      }

      // Close modal immediately
      setShowDeleteModal(false);
      setConversationToDelete(null);
      
      try {
        // Delete conversation from backend - this will soft delete all messages
        await api.delete(`/messages/conversation/${chatRoom}`);
        
        // Refresh conversations to ensure UI is updated and deleted messages are excluded
        await fetchConversations();
      } catch (error) {
        console.error('Error deleting conversation from backend:', error);
        // If backend deletion fails, refresh conversations anyway to sync state
        await fetchConversations();
        // Show error but don't restore the conversation since user already saw it deleted
        alert('Conversation removed from your list. Some messages may still exist in the database.');
      }
    } catch (error) {
      console.error('Error deleting conversation:', error);
      alert('Failed to delete conversation: ' + (error.response?.data?.message || error.message));
      // Refresh conversations on error to ensure state is correct
      await fetchConversations();
    } finally {
      setDeleting(false);
    }
  };

  const fetchAvailableStudents = useCallback(async () => {
    if (!normalizeId(user)) return;

    try {
      setLoadingStudents(true);
      // Fetch all hostels managed by this manager
      const hostelsResponse = await api.get(`/hostels?manager_id=${user.id}`);
      const hostels = hostelsResponse.data.success 
        ? (hostelsResponse.data.data?.docs || hostelsResponse.data.data || [])
        : [];

      if (hostels.length === 0) {
        setAvailableStudents([]);
        return;
      }

      // Fetch bookings for all hostels
      const hostelIds = hostels.map(h => h._id || h.id);
      const bookingsPromises = hostelIds.map(hostelId => 
        api.get(`/bookings?hostel_id=${hostelId}&status=approved`)
      );

      const bookingsResponses = await Promise.allSettled(bookingsPromises);
      const allBookings = [];
      
      bookingsResponses.forEach(response => {
        if (response.status === 'fulfilled') {
          const bookings = response.value.data.data?.docs || response.value.data.data || [];
          allBookings.push(...bookings);
        }
      });

      // Extract unique students
      const studentMap = new Map();
      allBookings.forEach(booking => {
        if (booking.student_id) {
          const studentId = typeof booking.student_id === 'object' 
            ? (booking.student_id._id || booking.student_id.id)
            : booking.student_id;
          
          if (studentId && !studentMap.has(studentId.toString())) {
            studentMap.set(studentId.toString(), {
              _id: studentId,
              name: booking.student_id.name || 'Unknown',
              email: booking.student_id.email || '',
              contact: booking.student_id.contact || {},
              profile_image: booking.student_id.profile_image,
              hostel_id: booking.hostel_id,
              room_id: booking.room_id
            });
          }
        }
      });

      const studentsList = Array.from(studentMap.values());
      setAvailableStudents(studentsList);
    } catch (error) {
      console.error('Error fetching available students:', error);
    } finally {
      setLoadingStudents(false);
    }
  }, [user]);

  const handleAddStudentClick = () => {
    setShowAddStudentModal(true);
    fetchAvailableStudents();
  };

  const handleAddStudent = (student) => {
    // Check if student is already in conversations
    const exists = conversations.some(conv => {
      const convStudentId = typeof conv.student._id === 'string' 
        ? conv.student._id 
        : (conv.student._id || conv.student.id)?.toString();
      const studentId = typeof student._id === 'string' 
        ? student._id 
        : (student._id || student.id)?.toString();
      return convStudentId === studentId;
    });

    if (exists) {
      alert('This student is already in your conversations list.');
      return;
    }

    // Remove from deleted conversations list if present (allows re-adding after deletion)
    const studentId = typeof student._id === 'string' 
      ? student._id 
      : (student._id || student.id)?.toString();
    const deletedConversations = JSON.parse(sessionStorage.getItem('deletedConversations') || '[]');
    const updatedDeleted = deletedConversations.filter(id => id !== studentId);
    sessionStorage.setItem('deletedConversations', JSON.stringify(updatedDeleted));

    // Add student to conversations list with a fresh conversation
    // This ensures that even if there were old messages, we start fresh
    const newConversation = {
      student: student,
      lastMessage: {
        createdAt: new Date(),
        content: { text: 'Start a conversation' }
      },
      unreadCount: 0,
      messages: [],
      isNewConversation: true // Flag to indicate this is a fresh start
    };

    setConversations(prev => [newConversation, ...prev]);
    setShowAddStudentModal(false);
    setSearchStudentQuery('');
    
    // Select the newly added conversation and clear any old messages
    setSelectedConversation(newConversation);
    setMessages([]); // Clear messages to ensure fresh start
  };

  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);

  const sendViaWhatsApp = async () => {
    if (!newMessage.trim() || !selectedConversation || sendingWhatsApp || !user) return;

    const studentId = normalizeId(selectedConversation.student);

    if (!studentId) {
      alert('Cannot send WhatsApp message: Student information not available');
      return;
    }

    try {
      setSendingWhatsApp(true);
      
      // Option 1: Send directly via API (if configured)
      try {
        const response = await api.post('/whatsapp/send', {
          receiver_id: studentId,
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
            receiver_id: studentId,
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
    if (!newMessage.trim() || !selectedConversation || sending) return;

    // Create consistent chatRoom format (same for both student and manager)
    // Sort IDs to ensure consistent format regardless of who sends first
    const managerId = normalizeId(user);
    const studentId = normalizeId(selectedConversation.student);
    const ids = [managerId, studentId].sort();
    const chatRoom = `${ids[0]}_${ids[1]}`;
    
    const messageData = {
      receiver_id: selectedConversation.student._id || selectedConversation.student.id,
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
        fetchConversations();
        
        // Clear isNewConversation flag after sending first message (so future messages can be fetched)
        if (selectedConversation?.isNewConversation) {
          setConversations(prev => prev.map(conv => {
            const convStudentId = typeof conv.student._id === 'string' 
              ? conv.student._id 
              : (conv.student._id || conv.student.id)?.toString();
            const selectedStudentId = normalizeId(selectedConversation.student);
            
            if (convStudentId === selectedStudentId) {
              return { ...conv, isNewConversation: false };
            }
            return conv;
          }));
          
          // Update selected conversation to remove the flag
          setSelectedConversation(prev => prev ? { ...prev, isNewConversation: false } : null);
        }
        
        // Refresh messages to ensure consistency with backend
        if (selectedConversation) {
          fetchMessages(selectedConversation);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message: ' + (error.response?.data?.message || error.message));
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
    conv.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.student.email.toLowerCase().includes(searchQuery.toLowerCase())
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
      {/* Header with Stats */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">💬 Messages & Communication</h2>
          <p className="text-gray-600 mt-1">Chat with students and manage conversations</p>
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
              <div className="text-sm opacity-90">Messages Today</div>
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
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={handleAddStudentClick}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Student
                </button>
              </div>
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
                      : 'No students have messaged you yet. Conversations will appear here when students contact you.'}
                  </p>
                  {!searchQuery && (
                    <div className="mt-4 text-sm text-gray-500">
                      <p>💡 <strong>Tip:</strong> Students can message you directly through the student portal.</p>
            </div>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {filteredConversations.map((conversation) => (
                    <div
                      key={conversation.student._id}
                      className={`w-full p-4 hover:bg-gray-50 transition duration-200 ${
                        selectedConversation?.student._id === conversation.student._id 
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
                              {getInitials(conversation.student.name)}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-semibold text-gray-900 truncate">
                                {conversation.student.name}
                              </p>
                              <span className="text-xs text-gray-500">
                                {formatMessageTime(conversation.lastMessage.createdAt || conversation.lastMessage.created_at)}
                              </span>
                            </div>
                            {/* Show last 2 messages from student (newest first) */}
                            {conversation.lastTwoMessages && conversation.lastTwoMessages.length > 0 ? (
                              <div className="space-y-0.5">
                                {conversation.lastTwoMessages.map((msg, idx) => {
                                  const msgText = msg.content?.text || 'No message preview';
                                  return (
                                    <p 
                                      key={msg._id || msg.id || idx} 
                                      className={`text-sm truncate ${
                                        idx === 0 ? 'text-gray-900 font-medium' : 'text-gray-600'
                                      }`}
                                      title={msgText}
                                    >
                                      {msgText}
                                    </p>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-sm text-gray-600 truncate" title={conversation.lastMessage.content?.text || 'No message preview'}>
                                {conversation.lastMessage.content?.text || 'No message preview'}
                              </p>
                            )}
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
                          {getInitials(selectedConversation.student.name)}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{selectedConversation.student.name}</p>
                        <p className="text-xs text-gray-600">{selectedConversation.student.email}</p>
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
                        <p className="text-sm text-gray-500 mt-1">Start a conversation with this student!</p>
                      </div>
                    </div>
                  ) : (
                    messages.map((message, index) => {
                      // Properly extract and compare sender ID - handle all possible formats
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
                      
                      const managerId = normalizeId(user);
                      const studentId = selectedConversation?.student
                        ? normalizeId(selectedConversation.student)
                        : null;
                      
                      // Determine if message is from manager (outgoing) or student (incoming)
                      // Manager messages go RIGHT (blue), Student messages go LEFT (white)
                      let isManager = false;
                      
                      // Method 1: Check if sender_id matches manager
                      if (senderId && managerId) {
                        isManager = senderId.toString() === managerId.toString();
                      }
                      
                      // Method 2: If sender check fails, check receiver_id
                      // If receiver is student, then sender must be manager
                      if (!isManager && studentId) {
                        let receiverId = null;
                        if (message.receiver_id) {
                          if (typeof message.receiver_id === 'object') {
                            receiverId = (message.receiver_id._id || message.receiver_id.id || message.receiver_id)?.toString();
                          } else {
                            receiverId = message.receiver_id?.toString();
                          }
                        }
                        if (receiverId && receiverId.toString() === studentId.toString()) {
                          isManager = true; // Receiver is student, so sender is manager
                        }
                      }
                      
                      // Method 3: If sender is student, then it's NOT from manager (incoming message)
                      if (!isManager && senderId && studentId) {
                        if (senderId.toString() === studentId.toString()) {
                          isManager = false; // Explicitly set to false for student messages
                        }
                      }
                      
                      // Debug logging for first few messages
                      if (index < 3) {
                        console.log(`[Message ${index}]`, {
                          senderId,
                          managerId,
                          isManager,
                          content: message.content?.text || message.content || '',
                          sender_id: message.sender_id,
                          sender: message.sender
                        });
                      }
                      
                      const showDate = formatDateHeader(message.createdAt, messages[index - 1]?.createdAt);
                      const messageText = message.content?.text || message.content || '';
                      
                      return (
                        <React.Fragment key={message._id || message.id || index}>
                          {showDate && (
                            <div className="flex items-center justify-center my-4">
                              <div className="text-xs text-gray-500 bg-gray-200 px-3 py-1 rounded-full">
                                {formatMessageTime(message.createdAt)}
                              </div>
                            </div>
                          )}
                          {/* Manager messages on RIGHT (outgoing - blue), Student messages on LEFT (incoming - white) */}
                          <div className={`flex ${isManager ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl ${
                              isManager
                                ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white'
                                : 'bg-white text-gray-900 shadow-md border border-gray-200'
                            }`}>
                              <p className="text-sm whitespace-pre-wrap break-words">{messageText}</p>
                              <p className={`text-xs mt-2 ${
                                isManager ? 'text-blue-100' : 'text-gray-500'
                          }`}>
                            {formatMessageTime(message.createdAt || message.created_at)}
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
                  <p className="mt-1 text-sm text-gray-500">Choose a student from the list to start chatting</p>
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
                {conversationToDelete.student?.name && (
                  <p className="text-sm text-gray-600 mb-4">
                    Conversation with <strong>{conversationToDelete.student.name}</strong> will be permanently removed.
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

      {/* Add Student Modal */}
      {showAddStudentModal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowAddStudentModal(false);
              setSearchStudentQuery('');
            }
          }}
        >
          <div 
            className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-lg font-medium text-gray-900">Add Student to Chat</h3>
                    <p className="text-sm text-gray-500 mt-1">Select a student from your hostels to start a conversation</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowAddStudentModal(false);
                    setSearchStudentQuery('');
                  }}
                  className="text-gray-400 hover:text-gray-500"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Search */}
            <div className="p-4 border-b border-gray-200">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search students by name or email..."
                  value={searchStudentQuery}
                  onChange={(e) => setSearchStudentQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
                <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Students List */}
            <div className="flex-1 overflow-y-auto p-4">
              {loadingStudents ? (
                <div className="flex justify-center items-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                </div>
              ) : availableStudents.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <h3 className="mt-2 text-sm font-medium text-gray-900">No Students Found</h3>
                  <p className="mt-1 text-sm text-gray-500">No students with approved bookings found in your hostels.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {availableStudents
                    .filter(student => {
                      if (!searchStudentQuery) return true;
                      const query = searchStudentQuery.toLowerCase();
                      return (
                        student.name?.toLowerCase().includes(query) ||
                        student.email?.toLowerCase().includes(query)
                      );
                    })
                    .map((student) => {
                      const isAlreadyAdded = conversations.some(conv => {
                        const convStudentId = typeof conv.student._id === 'string' 
                          ? conv.student._id 
                          : (conv.student._id || conv.student.id)?.toString();
                        const studentId = typeof student._id === 'string' 
                          ? student._id 
                          : (student._id || student.id)?.toString();
                        return convStudentId === studentId;
                      });

                      return (
                        <div
                          key={student._id}
                          className={`p-4 border rounded-lg transition-all ${
                            isAlreadyAdded
                              ? 'bg-gray-50 border-gray-200 opacity-60'
                              : 'bg-white border-gray-200 hover:border-green-300 hover:bg-green-50 cursor-pointer'
                          }`}
                          onClick={() => !isAlreadyAdded && handleAddStudent(student)}
                        >
                          <div className="flex items-center space-x-3">
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center flex-shrink-0 shadow-md">
                              <span className="text-lg font-bold text-white">
                                {student.name?.charAt(0).toUpperCase() || 'S'}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-gray-900 truncate">
                                  {student.name || 'Unknown Student'}
                                </p>
                                {isAlreadyAdded && (
                                  <span className="ml-2 px-2 py-1 text-xs font-medium text-gray-600 bg-gray-200 rounded">
                                    Added
                                  </span>
                                )}
                              </div>
                              {student.email && (
                                <p className="text-sm text-gray-600 truncate">{student.email}</p>
                              )}
                              {student.contact?.phone && (
                                <p className="text-xs text-gray-500">📞 {student.contact.phone}</p>
                              )}
                            </div>
                            {!isAlreadyAdded && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddStudent(student);
                                }}
                                className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors"
                                title="Add to conversations"
                              >
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Communication;
