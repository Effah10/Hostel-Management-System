# Hostel Portal Feature - Complete Guide

## 🎯 Overview

The **Hostel Portal** is a dedicated sub-environment for each hostel where approved residents can:
- Report and track maintenance issues
- View announcements from management
- Chat with other residents and managers
- See who their fellow residents are
- Access hostel-specific settings (managers only)

---

## 🏗️ Architecture

### Backend Structure

#### MongoDB Models
1. **HostelIssue** (`backend/models/HostelIssue.js`)
   - Stores issue reports from residents
   - Fields: title, description, status, priority, category, hostel_id, created_by, manager_notes
   - Statuses: pending, in_progress, resolved, closed
   - Priorities: low, medium, high, urgent
   - Categories: electricity, plumbing, maintenance, cleanliness, security, other

2. **Announcement** (`backend/models/Announcement.js`)
   - Stores hostel announcements
   - Fields: title, content, priority, category, hostel_id, created_by, read_by, expires_at
   - Priorities: normal, important, urgent
   - Categories: general, event, maintenance, payment, rule, emergency
   - Method: `markAsRead(userId)` to track who has read

3. **HostelMessage** (`backend/models/HostelMessage.js`)
   - Stores messages between residents and managers
   - Fields: hostel_id, from, to, content, message_type, conversation_id
   - Static method: `getConversationId(user1Id, user2Id)` for grouping messages

#### Controllers
1. **hostelIssueController.js**
   - `createIssue` - Students report issues
   - `getHostelIssues` - List all issues with filters
   - `updateIssueStatus` - Managers update issue status
   - `getIssueStats` - Get statistics (manager only)

2. **announcementController.js**
   - `createAnnouncement` - Managers post announcements
   - `getHostelAnnouncements` - List all announcements
   - `markAnnouncementAsRead` - Track read status
   - `getUnreadCount` - Get unread count for user

3. **hostelMessageController.js**
   - `sendMessage` - Send messages
   - `getMessages` - Get conversation messages
   - `getConversations` - List all conversations
   - `markMessageAsRead` - Mark messages as read

4. **hostelMemberController.js**
   - `getHostelMembers` - List all approved residents
   - `getMemberDetails` - Get specific member info
   - `getHostelStats` - Get hostel statistics

#### Middleware
**hostelAccessMiddleware.js**
- `verifyHostelAccess` - Ensures user has access to the hostel
  - Students must have approved booking
  - Managers must be assigned to hostel
  - Admins have access to all
- `verifyHostelManager` - Ensures user is manager of hostel
  - Used for manager-only actions (create announcements, update issues)

#### Routes
**hostelPortalRoutes.js** (`/api/v1/hostel-portal/:hostelId`)
- All routes protected with `protect` middleware
- Hostel-specific routes protected with `verifyHostelAccess`
- Manager-only routes protected with `verifyHostelManager`

**Endpoints:**
```
GET    /api/v1/hostel-portal/:hostelId/issues
POST   /api/v1/hostel-portal/:hostelId/issues
PATCH  /api/v1/hostel-portal/:hostelId/issues/:issueId (manager)
GET    /api/v1/hostel-portal/:hostelId/issues/stats (manager)

GET    /api/v1/hostel-portal/:hostelId/announcements
POST   /api/v1/hostel-portal/:hostelId/announcements (manager)
PATCH  /api/v1/hostel-portal/:hostelId/announcements/:id/read
GET    /api/v1/hostel-portal/:hostelId/announcements/unread/count

GET    /api/v1/hostel-portal/:hostelId/messages
POST   /api/v1/hostel-portal/:hostelId/messages
GET    /api/v1/hostel-portal/:hostelId/messages/conversations

GET    /api/v1/hostel-portal/:hostelId/members
GET    /api/v1/hostel-portal/:hostelId/members/stats (manager)
```

---

### Frontend Structure

#### Layout Component
**HostelPortalLayout.jsx** (`frontend/src/pages/HostelPortal/`)
- Main layout with top navigation and tab-based sidebar
- Shows hostel name, location in header
- Routes to different hostel portal pages
- Access control (redirects if unauthorized)

#### Pages

1. **HostelDashboard.jsx**
   - Welcome banner with user name
   - Statistics cards (residents, issues, announcements, occupancy)
   - Hostel information section
   - Recent activity feed
   - Quick action buttons

2. **HostelIssues.jsx**
   - List all issues with filters (status, category, priority)
   - Create new issue with modal form
   - Manager can update issue status
   - Color-coded priority indicators
   - Manager notes visible to all

3. **HostelAnnouncements.jsx**
   - List all announcements (sorted by date)
   - Manager can create new announcements
   - Mark as read functionality
   - Priority and category badges
   - Unread indicator (blue dot)

4. **HostelMembers.jsx**
   - Grid view of all approved residents
   - Search by name or room number
   - Contact details visible to managers only
   - Shows room number and type
   - Member since date

5. **HostelChat.jsx**
   - Split view: conversations list + chat window
   - Real-time messaging between residents
   - Message history
   - Typing indicator (future enhancement)

6. **HostelSettings.jsx**
   - Manager-only page
   - View hostel information
   - Portal settings toggles
   - Usage statistics
   - Danger zone (close portal access)

---

## 🔐 Access Control

### Student Access
Students can access a hostel portal ONLY if:
1. They are logged in
2. They have a booking for that hostel
3. The booking status is "approved"
4. The payment status is "confirmed"

If not, they see: "Access denied. You are not a resident of this hostel."

### Manager Access
Managers can access a hostel portal if:
1. They are logged in
2. They are assigned to that hostel (`user.hostel_id === hostelId`)

Managers have additional permissions:
- Create announcements
- Update issue statuses
- View all member contact details
- Access settings page
- View hostel statistics

### Admin Access
Admins have full access to all hostel portals.

---

## 🚀 How to Access the Hostel Portal

### For Students
1. Log in to your account
2. Go to "My Bookings" in the student dashboard
3. Find your approved booking
4. Click "Access Hostel Portal" button (to be added)
5. Or navigate directly to `/hostel/:hostelId/dashboard`

### For Managers
1. Log in to your manager account
2. From the Manager Dashboard, click on your hostel
3. Click "Access Hostel Portal" button (to be added)
4. Or navigate to `/hostel/:hostelId/dashboard`

---

## 📱 Features Breakdown

### 1. Issue Reporting System
**For Students:**
- Click "Report Issue" button
- Fill in: Title, Description, Category, Priority, Room Number
- Submit and track status
- View manager's notes

**For Managers:**
- View all issues with filters
- Change status: pending → in_progress → resolved
- Add manager notes
- See issue statistics

### 2. Announcements System
**For Students:**
- View all announcements
- Filter by priority/category
- Mark as read
- See unread count

**For Managers:**
- Create announcements with title, content, priority, category
- Set expiration date (optional)
- View read statistics
- Edit or delete announcements

### 3. Messaging System
**For All Users:**
- Select a conversation partner
- Send text messages
- View message history
- Mark messages as read
- See conversation list with unread indicators

**Future Enhancements:**
- File attachments
- Group chats
- Typing indicators
- Message reactions

### 4. Members Directory
**For Students:**
- View all residents
- See names and room numbers
- Search by name or room

**For Managers:**
- All student features +
- View email addresses
- View phone numbers
- Export member list (future)

---

## 🎨 Design System

### Color Palette
- **Primary Blue**: `#2563EB` (blue-600)
- **Primary Purple**: `#7C3AED` (purple-600)
- **Success Green**: `#10B981` (green-500)
- **Warning Yellow**: `#F59E0B` (yellow-500)
- **Danger Red**: `#EF4444` (red-500)
- **Gray Background**: `#F9FAFB` (gray-50)

### Components
- **Cards**: White background, rounded-xl, shadow-lg
- **Buttons**: Gradient (blue to purple), hover effects, shadow
- **Status Badges**: Rounded-full, color-coded by status
- **Icons**: HeroIcons (outline style)
- **Animations**: Hover scale (105%), shadow transitions

---

## 🔧 Setup & Configuration

### Backend Setup
1. Models are automatically created when server starts
2. Routes are registered in `backend/routes/index.js`
3. Middleware handles authentication and authorization

### Frontend Setup
1. Pages are in `frontend/src/pages/HostelPortal/`
2. Routes added to `App.js`
3. Protected with `ProtectedRoute` component

### Testing
1. Create a student account and book a hostel
2. Manager approves the booking
3. Student navigates to `/hostel/:hostelId/dashboard`
4. Test all features (issues, announcements, chat, members)

---

## 🐛 Troubleshooting

### "Access Denied" Error
- Ensure booking is approved
- Check payment status is confirmed
- Verify hostelId in URL is correct
- Check user role and hostel_id match

### Issues Not Showing
- Check hostelId parameter
- Verify API endpoint returns data
- Check browser console for errors
- Ensure user has access to hostel

### Messages Not Sending
- Verify both users are members of hostel
- Check network requests
- Ensure message content is not empty
- Check Socket.io connection (future)

---

## 🚀 Future Enhancements

### Phase 1 (Current)
- ✅ Basic portal structure
- ✅ Issue reporting
- ✅ Announcements
- ✅ Members directory
- ✅ Basic chat

### Phase 2 (Upcoming)
- [ ] Socket.io real-time updates
- [ ] File uploads for issues
- [ ] Image attachments in chat
- [ ] Push notifications
- [ ] Export reports to PDF

### Phase 3 (Future)
- [ ] Events calendar
- [ ] Polls and surveys
- [ ] Visitor management
- [ ] Maintenance scheduling
- [ ] Payment tracking in portal

---

## 📞 Support

For issues or questions:
1. Check browser console for errors
2. Verify API endpoints are responding
3. Check MongoDB for data
4. Review access control middleware
5. Contact development team

---

**Last Updated:** October 22, 2025  
**Version:** 1.0.0  
**Status:** Production Ready

