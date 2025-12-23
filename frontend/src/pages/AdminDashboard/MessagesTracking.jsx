import React, { useState, useEffect } from 'react';
import api from '../../api/axiosConfig';

const MessagesTracking = () => {
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('conversations');
  const [stats, setStats] = useState({
    totalMessages: 0,
    totalConversations: 0,
    unreadMessages: 0,
    todayMessages: 0
  });

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      if (activeTab === 'conversations') {
        await fetchConversations();
      } else {
        await fetchMessages();
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const fetchConversations = async () => {
    try {
      const response = await api.get('/messages');
      const allMessages = response.data?.data?.docs || response.data?.data || response.data || [];

      // Group messages by conversation (chatRoom)
      const conversationMap = new Map();
      allMessages.forEach(message => {
        if (message.deleted || message.is_deleted || message.deleted_at) return;

        const chatRoom = message.chat_room || message.chatRoom;
        if (!chatRoom) return;

        if (!conversationMap.has(chatRoom)) {
          conversationMap.set(chatRoom, {
            chatRoom,
            participants: [],
            lastMessage: message,
            messageCount: 0,
            unreadCount: 0
          });
        }

        const conv = conversationMap.get(chatRoom);
        conv.messageCount++;
        
        if (!message.is_read) {
          conv.unreadCount++;
        }

        const msgDate = new Date(message.createdAt || message.created_at || 0);
        const lastMsgDate = new Date(conv.lastMessage.createdAt || conv.lastMessage.created_at || 0);
        if (msgDate > lastMsgDate) {
          conv.lastMessage = message;
        }

        // Add participants
        if (message.sender_id && typeof message.sender_id === 'object') {
          const senderId = message.sender_id._id?.toString();
          if (!conv.participants.find(p => p._id === senderId)) {
            conv.participants.push(message.sender_id);
          }
        }
        if (message.receiver_id && typeof message.receiver_id === 'object') {
          const receiverId = message.receiver_id._id?.toString();
          if (!conv.participants.find(p => p._id === receiverId)) {
            conv.participants.push(message.receiver_id);
          }
        }
      });

      const conversationsList = Array.from(conversationMap.values());
      conversationsList.sort((a, b) => {
        const dateA = new Date(a.lastMessage.createdAt || a.lastMessage.created_at || 0);
        const dateB = new Date(b.lastMessage.createdAt || b.lastMessage.created_at || 0);
        return dateB - dateA;
      });

      setConversations(conversationsList);

      // Calculate stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayMessages = allMessages.filter(msg => {
        const msgDate = new Date(msg.createdAt || msg.created_at || 0);
        return msgDate >= today;
      }).length;

      setStats({
        totalMessages: allMessages.length,
        totalConversations: conversationsList.length,
        unreadMessages: allMessages.filter(msg => !msg.is_read).length,
        todayMessages
      });
    } catch (error) {
      console.error('Error fetching conversations:', error);
      throw error;
    }
  };

  const fetchMessages = async () => {
    try {
      const response = await api.get('/messages');
      const allMessages = response.data?.data?.docs || response.data?.data || response.data || [];
      
      // Filter out deleted messages
      const activeMessages = allMessages.filter(msg => 
        !msg.deleted && !msg.is_deleted && !msg.deleted_at
      );

      // Sort by date (newest first)
      activeMessages.sort((a, b) => {
        const dateA = new Date(a.createdAt || a.created_at || 0);
        const dateB = new Date(b.createdAt || b.created_at || 0);
        return dateB - dateA;
      });

      setMessages(activeMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      throw error;
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatMessageTime = (date) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    const now = new Date();
    const diffInHours = (now - d) / (1000 * 60 * 60);

    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (diffInHours < 48) return 'Yesterday';
    return d.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-20 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="text-sm text-red-600 mt-1">{error}</p>
            <button onClick={fetchData} className="mt-2 text-sm text-red-600 hover:text-red-500 underline">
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
          <h2 className="text-2xl font-bold text-gray-900">Messages & Conversations</h2>
          <p className="text-gray-600 mt-1">Track all messages and conversations in the system</p>
        </div>
        <button
          onClick={fetchData}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Messages</dt>
                  <dd className="text-2xl font-bold text-gray-900">{stats.totalMessages}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Conversations</dt>
                  <dd className="text-2xl font-bold text-gray-900">{stats.totalConversations}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Unread</dt>
                  <dd className="text-2xl font-bold text-yellow-600">{stats.unreadMessages}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-purple-500 rounded-md p-3">
                <svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Today</dt>
                  <dd className="text-2xl font-bold text-purple-600">{stats.todayMessages}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white shadow rounded-lg">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            <button
              onClick={() => setActiveTab('conversations')}
              className={`py-4 px-6 text-sm font-medium ${
                activeTab === 'conversations'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Conversations
            </button>
            <button
              onClick={() => setActiveTab('messages')}
              className={`py-4 px-6 text-sm font-medium ${
                activeTab === 'messages'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              All Messages
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'conversations' ? (
            <div className="space-y-4">
              {conversations.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No conversations found</p>
              ) : (
                conversations.map((conv) => (
                  <div key={conv.chatRoom} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-sm font-medium text-gray-900">
                            Participants:
                          </span>
                          {conv.participants.map((p, idx) => (
                            <span key={idx} className="text-sm text-gray-600">
                              {p.name || p.email || 'Unknown'}
                              {idx < conv.participants.length - 1 && ', '}
                            </span>
                          ))}
                        </div>
                        <p className="text-sm text-gray-600 mb-1">
                          Last message: {conv.lastMessage.content?.text || 'N/A'}
                        </p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <span>Messages: {conv.messageCount}</span>
                          <span>Unread: {conv.unreadCount}</span>
                          <span>Last: {formatMessageTime(conv.lastMessage.createdAt)}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-gray-500">
                          {formatDate(conv.lastMessage.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {messages.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No messages found</p>
              ) : (
                messages.slice(0, 100).map((message) => (
                  <div key={message._id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-sm font-medium text-gray-900">
                            From: {message.sender_id?.name || message.sender_id?.email || 'Unknown'}
                          </span>
                          <span className="text-sm text-gray-500">→</span>
                          <span className="text-sm text-gray-600">
                            To: {message.receiver_id?.name || message.receiver_id?.email || 'Unknown'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 mb-1">
                          {message.content?.text || 'No text content'}
                        </p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <span>Room: {message.chat_room || message.chatRoom || 'N/A'}</span>
                          <span>Read: {message.is_read ? 'Yes' : 'No'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-gray-500">
                          {formatDate(message.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessagesTracking;

