<!-- cb4b2615-15ac-4348-a542-0da5f02b7c61 d7d09c3f-af7c-4d6e-acb8-7b58bb9f3a36 -->
# User Dashboard UI Setup

## Overview

Build a comprehensive User Dashboard page at `/dashboard` for authenticated students/residents with a modern, responsive design using TailwindCSS. The dashboard will feature a top navbar, sidebar navigation, and quick stats cards with placeholder data.

## Key Changes

### 1. Create Dashboard Directory and Component

**File:** `frontend/src/pages/Dashboard/UserDashboard.jsx`

- Create new dashboard component with:
- **Top Navbar**: User name display, notifications bell icon, logout button
- **Sidebar Navigation**: Links for Dashboard, My Bookings, Payments, Issues, Messages, Profile
- **Main Content Area**: 
- Welcome message with user's name
- 4 stat cards: Current Room/Hostel, Active Bookings, Payment Status, Reported Issues
- Use placeholder/dummy data for now
- Match existing blue theme (blue-600 primary color) from Login.jsx and Register.jsx
- Use TailwindCSS for styling (already configured)
- Implement responsive design (mobile hamburger menu, collapsible sidebar)
- Add smooth transitions and subtle animations

### 2. Update Routing Configuration

**File:** `frontend/src/App.js`

- Import `UserDashboard` component
- Add new protected route: `/dashboard` → `<UserDashboard />`
- Keep existing `/home` route for backward compatibility
- Update Login/Register success redirects from `/home` to `/dashboard` in future iterations

### 3. Authentication Protection

- Wrap `/dashboard` route with existing `<ProtectedRoute>` component
- Redirect unauthenticated users to `/login`
- Access user data from `localStorage.getItem('user')`

## Design Specifications

### Color Theme (from existing pages)

- Primary: `bg-blue-600`, `text-blue-600`
- Hover: `bg-blue-700`, `hover:bg-blue-700`
- Accent: `bg-blue-50`, `text-blue-100`
- Background: `bg-gray-50`
- Cards: `bg-white` with `shadow` and `rounded-lg`

### Stat Cards Layout

1. **Current Room/Hostel** - Icon: Building/Home
2. **Active Bookings** - Icon: Calendar
3. **Payment Status** - Icon: Credit Card
4. **Reported Issues** - Icon: Alert Triangle

### Responsive Breakpoints

- Mobile: Single column, hamburger menu
- Tablet (lg): Sidebar appears, 2-column stats
- Desktop: Full layout, 4-column stats

## Implementation Notes

- No backend integration yet - use static placeholder data
- Reuse existing SVG icons pattern from Login.jsx/Register.jsx
- Sidebar navigation items are functional links (can be `#` for now)
- Notification icon in navbar is decorative for now
- Ensure visual consistency with existing auth pages

### To-dos

- [ ] Create UserDashboard.jsx component with navbar, sidebar, and stat cards using placeholder data
- [ ] Add /dashboard protected route in App.js and import UserDashboard component
- [ ] Test responsive design on mobile, tablet, and desktop viewports