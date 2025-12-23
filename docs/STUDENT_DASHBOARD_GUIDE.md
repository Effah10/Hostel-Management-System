# Student Dashboard Guide

## 🎯 Overview

The **Student Dashboard** is a comprehensive, modern, and interactive portal that allows students to explore hostels, manage their selections, and book accommodations seamlessly.

## 📍 Access

**URL**: `/student-dashboard`

**Authentication**: Students must be logged in to access the dashboard. The system automatically redirects students to the dashboard upon successful login.

---

## 🏗️ Architecture

### Backend Components

#### 1. Selection Model (`backend/models/Selection.js`)
- Manages student's saved hostel selections
- Fields:
  - `student_id`: Reference to the student
  - `hostel_id`: Reference to the hostel
  - `notes`: Optional notes about the selection
  - Timestamps: `createdAt`, `updatedAt`

#### 2. Selection Controller (`backend/controllers/selectionController.js`)
Handles all selection-related operations:
- `addToSelection`: Add a hostel to selection
- `getSelections`: Get all selections for a student
- `removeFromSelection`: Remove by selection ID
- `removeFromSelectionByHostelId`: Remove by hostel ID
- `clearSelections`: Clear all selections
- `updateSelection`: Update selection notes

#### 3. Selection Routes (`backend/routes/selectionRoutes.js`)
API Endpoints:
- `GET /api/v1/selections` - Get all selections
- `POST /api/v1/selections` - Add to selection
- `PUT /api/v1/selections/:id` - Update selection
- `DELETE /api/v1/selections/:id` - Remove from selection
- `DELETE /api/v1/selections/hostel/:hostel_id` - Remove by hostel ID
- `DELETE /api/v1/selections` - Clear all selections

All routes are protected and restricted to students only.

### Frontend Components

#### 1. Student Dashboard (`StudentDashboard.jsx`)
Main container component with:
- **Top Navigation Bar**: Logo, branding, user profile
- **User Menu Dropdown**: Settings, notifications, logout
- **Tab Navigation**: Navigate between different sections
- **Routing**: Handles all sub-routes

#### 2. Hostel Explorer (`HostelExplorer.jsx`)
Main hostel browsing page featuring:
- **Comprehensive Filters**:
  - Search by name
  - Filter by school/state
  - Filter by location/city
  - Price range slider (dual-range)
- **Hostel Grid Display**:
  - Hostel cards with images
  - Price range
  - Available rooms count
  - Location and contact info
  - Amenities preview
  - Room types available
- **Selection Management**:
  - "Add to Selection" button
  - "Remove from Selection" for already selected hostels
  - Visual indicator for selected hostels
- **Room Details Modal**:
  - View all available rooms
  - Room specifications (capacity, type, price)
  - Floor information
  - Available slots
  - Room amenities

#### 3. My Selection (`MySelection.jsx`)
Cart-like system for saved hostels:
- **Selection Cards**:
  - Hostel information
  - Available rooms list
  - Room details with pricing
  - "Book This Room" buttons
- **Booking Modal**:
  - Select check-in date
  - Choose duration (1-12 months)
  - Auto-calculated check-out date
  - Special requests field
  - Pricing summary with security deposit
  - Important notices and guidelines
- **Actions**:
  - Remove hostels from selection
  - Book rooms directly
  - View detailed information

#### 4. My Bookings (`MyBookings.jsx`)
Booking history and management:
- **Active Booking Display**:
  - Current booking with full details
  - Payment status
  - Countdown timer for pending payments
  - Upload payment proof button
  - Cancel booking option
- **Booking History**:
  - All past and current bookings
  - Sortable and filterable
  - Status indicators
  - Booking details at a glance

---

## 🎨 Features

### 1. Hostel Explorer

#### Filters
- **Search**: Search hostels by name (case-insensitive)
- **School Filter**: Filter by state (acting as school)
- **Location Filter**: Filter by city
- **Price Range**: Dual-slider for min and max price filtering
- **Reset Filters**: Clear all filters with one click

#### Display
- **Grid Layout**: Responsive 1-3 column grid
- **Hostel Cards**: Beautiful cards with:
  - Hover effects (shadow, lift animation)
  - Primary image or placeholder
  - Hostel name and description
  - Location with icon
  - Contact information
  - Available room count badge
  - Room types available
  - Price range display
  - Amenities preview
  - Selection status indicator

#### Interactions
- **View Rooms**: Opens modal with all available rooms
- **Add/Remove Selection**: Toggle selection status
- **Real-time Updates**: Selection status updates immediately

### 2. My Selection

#### Selection Management
- **Grid Display**: Shows all selected hostels
- **Room Listings**: Each hostel shows available rooms
- **Quick Actions**: Remove from selection, view details

#### Booking Flow
1. Click "Book This Room" on any room
2. Modal opens with booking form
3. Fill in:
   - Check-in date (validates minimum date)
   - Duration in months (1-12)
   - Check-out date (auto-calculated)
   - Special requests (optional)
4. Review pricing summary:
   - Monthly rate
   - Total amount
   - Security deposit (10%)
5. Confirm booking
6. Redirects to My Bookings

### 3. My Bookings

#### Active Booking
- **Highlighted Display**: Special card for current booking
- **Status Indicators**: Color-coded status badges
- **Payment Timer**: Countdown for pending payments
- **Action Buttons**: Upload proof, cancel booking

#### Booking History
- **Complete List**: All bookings (past and current)
- **Details View**: Expandable booking details
- **Filters**: Sort by date, status, semester

---

## 🔐 Authentication & Security

### Protected Routes
- All student dashboard routes require authentication
- Automatic redirect to login if not authenticated
- Role-based access control (students only)

### Logout Functionality
- **Location**: User menu dropdown (top-right)
- **Process**:
  1. Confirmation dialog
  2. Clear token from localStorage
  3. Clear user data from localStorage
  4. Redirect to login page

---

## 🎯 User Flow

### New Student Flow
1. **Login** → System detects student role
2. **Auto-redirect** → `/student-dashboard`
3. **Hostel Explorer** → Browse available hostels
4. **Filter & Search** → Find suitable hostels
5. **Add to Selection** → Save interesting hostels
6. **My Selection** → Review saved hostels
7. **Book Room** → Complete booking form
8. **My Bookings** → View booking and make payment

### Returning Student Flow
1. **Login** → Auto-redirect to dashboard
2. **My Bookings** → Check booking status
3. **Upload Payment** → If payment pending
4. **Explore More** → Browse additional hostels
5. **Manage Selection** → Add/remove hostels

---

## 🎨 Design System

### Colors
- **Primary**: Blue (600-700)
- **Secondary**: Purple (600-700)
- **Success**: Green (500-600)
- **Warning**: Yellow (400-500)
- **Error**: Red (500-600)
- **Background**: Gray (50) with blue gradient

### Room Type Colors
- **Single**: Blue
- **Double**: Green
- **Triple**: Yellow
- **Quad**: Purple
- **Dormitory**: Red

### Status Colors
- **Pending**: Yellow
- **Approved**: Green
- **Rejected**: Red
- **Cancelled**: Gray
- **Completed**: Blue

### Animations
- **Hover Effects**: Lift and shadow on cards
- **Transitions**: Smooth 200-300ms transitions
- **Loading States**: Skeleton loaders and spinners
- **Icons**: SVG icons with smooth transitions

---

## 📱 Responsive Design

### Breakpoints
- **Mobile**: < 640px (1 column)
- **Tablet**: 640px - 1024px (2 columns)
- **Desktop**: > 1024px (3 columns)

### Mobile Optimizations
- **Tab Navigation**: Horizontal scroll on mobile
- **Filters**: Stack vertically on small screens
- **Cards**: Full width on mobile
- **Modals**: Full screen on mobile

---

## 🔧 Technical Details

### State Management
- React hooks (useState, useEffect)
- Local state for UI components
- API calls for data fetching

### API Integration
- Axios instance with interceptors
- Automatic token injection
- Error handling and retry logic
- 401 handling (auto-logout)

### Data Flow
1. Component mounts
2. Fetch data from API
3. Update local state
4. Render UI
5. User interaction
6. API call
7. Update state
8. Re-render

### Performance Optimizations
- Lazy loading of images
- Debounced search
- Pagination support
- Cached API responses

---

## 🚀 Getting Started

### For Students

1. **Register/Login**
   ```
   Navigate to /register or /login
   Create account or sign in
   ```

2. **Explore Hostels**
   ```
   Use filters to narrow down options
   Click "View Rooms" to see available rooms
   Click "Add to Selection" to save hostels
   ```

3. **Manage Selection**
   ```
   Go to "My Selection" tab
   Review saved hostels
   Click "Book This Room" to proceed
   ```

4. **Complete Booking**
   ```
   Fill in booking details
   Review pricing
   Confirm booking
   Upload payment proof within 48 hours
   ```

### For Developers

1. **Backend Setup**
   ```bash
   cd backend
   npm install
   npm start
   ```

2. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   npm start
   ```

3. **Environment Variables**
   ```
   Backend: PORT, MONGODB_URI, JWT_SECRET
   Frontend: REACT_APP_API_URL
   ```

---

## 📊 API Endpoints Summary

### Hostels
- `GET /api/v1/hostels` - Get all hostels
- `GET /api/v1/hostels/:id` - Get single hostel

### Rooms
- `GET /api/v1/rooms` - Get all rooms
- `GET /api/v1/rooms/:id` - Get single room

### Selections
- `GET /api/v1/selections` - Get user selections
- `POST /api/v1/selections` - Add to selection
- `DELETE /api/v1/selections/:id` - Remove from selection
- `DELETE /api/v1/selections/hostel/:hostel_id` - Remove by hostel

### Bookings
- `GET /api/v1/bookings` - Get user bookings
- `POST /api/v1/bookings` - Create booking
- `PUT /api/v1/bookings/:id/cancel` - Cancel booking

---

## 🎓 Best Practices

### For Students
1. **Search Efficiently**: Use filters to narrow down options
2. **Compare Options**: Add multiple hostels to selection before deciding
3. **Book Early**: Rooms fill up quickly
4. **Pay Promptly**: Upload payment proof within 48 hours
5. **Read Rules**: Check hostel rules before booking

### For Developers
1. **Error Handling**: Always handle API errors gracefully
2. **Loading States**: Show appropriate loading indicators
3. **Validation**: Validate all form inputs
4. **Security**: Never expose sensitive data
5. **Testing**: Test all user flows thoroughly

---

## 🐛 Troubleshooting

### Common Issues

#### Cannot see hostels
- Check if backend is running
- Verify API endpoint configuration
- Check browser console for errors

#### Cannot add to selection
- Ensure you're logged in
- Check if selection already exists
- Verify role is 'student'

#### Booking fails
- Verify all required fields are filled
- Check room availability
- Ensure check-in date is valid

#### Logout not working
- Clear browser cache
- Check localStorage
- Verify token is being cleared

---

## 📝 Future Enhancements

### Planned Features
1. **Advanced Filters**
   - Distance from university
   - Amenities filtering
   - Rating-based filtering
   - Price history

2. **Comparison Tool**
   - Compare multiple hostels side-by-side
   - Feature comparison matrix
   - Price comparison

3. **Reviews & Ratings**
   - Student reviews
   - Photo uploads
   - Rating system
   - Comments

4. **Payment Integration**
   - Online payment gateway
   - Payment history
   - Receipt generation
   - Refund processing

5. **Notifications**
   - Email notifications
   - Push notifications
   - SMS alerts
   - Real-time updates

6. **Virtual Tours**
   - 360° hostel views
   - Room tours
   - Facility previews

---

## 📞 Support

For issues or questions:
- **Technical**: Create an issue in the repository
- **General**: Contact support team
- **Emergency**: Use the emergency contact feature

---

## 📄 License

This project is part of the HostelHub Management System.

---

**Last Updated**: October 2025  
**Version**: 1.0.0  
**Author**: HostelHub Development Team

