import React, { useEffect, useMemo, useState } from 'react';
import api from '../../api/axiosConfig';

const AdminChat = () => {
  const [conversations, setConversations] = useState([]);
  const [managers, setManagers] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [activeParticipant, setActiveParticipant] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [view, setView] = useState('conversations');

  const currentUser = useMemo(() => {
    const stored = localStorage.getItem('user');
    return stored ? JSON.parse(stored) : null;
  }, []);

  const normalizeId = (value) => {
    if (!value) return null;
    if (typeof value === 'string') return value;
    const id = value._id || value.id;
    return id ? id.toString() : null;
  };

  const currentUserId = normalizeId(currentUser);

  const buildChatRoom = (id1, id2) => {
    if (!id1 || !id2) return null;
    return [id1, id2].sort().join('_');
  };

  const fetchConversations = async () => {
    const response = await api.get('/messages/rooms');
    const rooms = response.data?.data || [];
    setConversations(rooms);
  };

  const fetchManagers = async () => {
    const response = await api.get('/auth/users');
    const users = response.data?.data?.docs || response.data?.data || response.data || [];
    setManagers(users.filter((u) => u.role === 'manager'));
  };

  const fetchMessages = async (roomId) => {
    if (!roomId) return;
    setChatLoading(true);
    try {
      const response = await api.get(`/messages/room/${roomId}`, { params: { limit: 100 } });
      const data = response.data?.data?.docs || response.data?.data || [];
      setMessages(data.reverse());
      await api.put(`/messages/${roomId}/read`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load messages.');
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        setError(null);
        await Promise.all([fetchConversations(), fetchManagers()]);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load chat data.');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const openConversation = (roomId, participant) => {
    setActiveRoom(roomId);
    setActiveParticipant(participant || null);
    fetchMessages(roomId);
  };

  const startConversationWithManager = (manager) => {
    const managerId = normalizeId(manager);
    if (!currentUserId || !managerId) return;
    const room = buildChatRoom(currentUserId, managerId);
    if (!room) return;
    setActiveRoom(room);
    setActiveParticipant(manager);
    fetchMessages(room);
  };

  const handleSend = async () => {
    const receiverId = normalizeId(activeParticipant);
    if (!inputValue.trim() || !activeRoom || !receiverId) return;
    const payload = {
      receiver_id: receiverId,
      chat_room: activeRoom,
      message_type: 'text',
      content: { text: inputValue.trim() }
    };
    try {
      const response = await api.post('/messages', payload);
      const newMessage = response.data?.data;
      setMessages((prev) => [...prev, newMessage]);
      setInputValue('');
      await fetchConversations();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    }
  };

  const filteredManagers = managers.filter((manager) => {
    const term = search.toLowerCase();
    return (
      manager.name?.toLowerCase().includes(term) ||
      manager.email?.toLowerCase().includes(term)
    );
  });

  const findParticipant = (room) => {
    const sender = room.sender?.[0];
    const receiver = room.receiver?.[0];
    if (normalizeId(sender) === currentUserId) return receiver || sender;
    return sender || receiver;
  };

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-6 bg-gray-200 rounded w-1/4"></div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Admin Chat</h2>
        <p className="text-gray-600">Message managers directly and monitor conversations.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3">
          <div className="border-r border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <div className="flex gap-2">
                <button
                  onClick={() => setView('conversations')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg ${
                    view === 'conversations'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  Conversations
                </button>
                <button
                  onClick={() => setView('managers')}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg ${
                    view === 'managers'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  Managers
                </button>
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="mt-3 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              />
            </div>
            <div className="max-h-[520px] overflow-y-auto">
              {view === 'conversations' && (
                <div className="divide-y divide-gray-200">
                  {conversations.length === 0 && (
                    <div className="p-4 text-sm text-gray-500">No conversations yet.</div>
                  )}
                  {conversations.map((room) => {
                    const participant = findParticipant(room);
                    const lastMessage = room.last_message?.content?.text || 'No messages yet';
                    return (
                      <button
                        key={room._id}
                        onClick={() => openConversation(room._id, participant)}
                        className={`w-full text-left p-4 hover:bg-gray-50 ${
                          activeRoom === room._id ? 'bg-blue-50' : ''
                        }`}
                      >
                        <p className="text-sm font-semibold text-gray-900">
                          {participant?.name || participant?.email || 'Unknown'}
                        </p>
                        <p className="text-xs text-gray-500 line-clamp-1">{lastMessage}</p>
                        {room.unread_count > 0 && (
                          <span className="inline-flex mt-2 px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded-full">
                            {room.unread_count} unread
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {view === 'managers' && (
                <div className="divide-y divide-gray-200">
                  {filteredManagers.length === 0 && (
                    <div className="p-4 text-sm text-gray-500">No managers found.</div>
                  )}
                  {filteredManagers.map((manager) => (
                    <button
                      key={manager._id}
                      onClick={() => startConversationWithManager(manager)}
                      className="w-full text-left p-4 hover:bg-gray-50"
                    >
                      <p className="text-sm font-semibold text-gray-900">{manager.name || 'Manager'}</p>
                      <p className="text-xs text-gray-500">{manager.email}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col">
            <div className="border-b border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-900">
                {activeParticipant?.name || activeParticipant?.email || 'Select a conversation'}
              </h3>
              <p className="text-xs text-gray-500">
                {activeParticipant?.email || 'No active chat'}
              </p>
            </div>
            <div className="flex-1 p-4 space-y-3 max-h-[520px] overflow-y-auto bg-gray-50">
              {chatLoading ? (
                <div className="text-sm text-gray-500">Loading messages...</div>
              ) : messages.length === 0 ? (
                <div className="text-sm text-gray-500">No messages yet.</div>
              ) : (
                messages.map((msg) => {
                  const senderId = normalizeId(msg.sender_id);
                  const isMe = senderId === currentUserId;
                  return (
                    <div
                      key={msg._id || `${msg.createdAt}-${msg.content?.text}`}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs rounded-lg px-3 py-2 text-sm shadow ${
                          isMe ? 'bg-blue-600 text-white' : 'bg-white text-gray-800'
                        }`}
                      >
                        {msg.content?.text || 'No text'}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="border-t border-gray-200 p-4 flex gap-2">
              <input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <button
                onClick={handleSend}
                disabled={!inputValue.trim() || !activeRoom || !activeParticipant}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminChat;
