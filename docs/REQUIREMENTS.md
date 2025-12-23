
Below is a **complete, professional-level full system requirement document**, written in a clear, detailed, and developer-friendly format you can use as a reference prompt or foundation for every phase.

---

## 🏠 HOSTEL MANAGEMENT SYSTEM (HMS)

### 💡 Master Requirement Specification

---

### 🧭 1. System Overview

The **Hostel Management System (HMS)** is a full-stack web application designed to streamline hostel operations for educational institutions or private hostel owners.
It serves **three primary user roles**:

* 🧑‍🎓 **Student (Occupant)**
* 🧑‍💼 **Hostel Manager**
* 👨‍💻 **Admin**

The platform enables:

* Students to explore hostels, view room availability, book spaces, report issues, and communicate with peers or management.
* Hostel managers to manage hostels, monitor occupancy, address issues, and handle bookings.
* Admins to oversee the entire ecosystem, add hostels, assign managers, and track system analytics.

---

### ⚙️ 2. Technology Stack

| Area           | Technologies                                                      |
| -------------- | ----------------------------------------------------------------- |
| **Frontend**   | React (Vite) + TailwindCSS + shadcn/ui + Framer Motion + Recharts |
| **Backend**    | Node.js + Express.js + Mongoose + Socket.io                       |
| **Database**   | MongoDB Atlas                                                     |
| **Auth**       | JWT (JSON Web Token)                                              |
| **Realtime**   | Socket.io (Chat + Notifications)                                  |
| **Deployment** | Vercel/Netlify (Frontend), Render/Heroku (Backend)                |
| **Testing**    | Postman / Jest (optional)                                         |

---

### 🧩 3. System Roles & Permissions

#### 👨‍💻 Admin

* Full system access.
* Add/edit/delete hostels.
* Assign or remove managers.
* View global analytics dashboard.
* Monitor all users, bookings, issues.
* Send announcements or notifications.
* Access audit logs.

#### 🧑‍💼 Hostel Manager

* Manage assigned hostel(s).
* Add/edit rooms and room details.
* Approve or reject student bookings.
* Handle student issues and mark resolution.
* View room occupancy and revenue summaries.
* Chat with students within their hostel.

#### 🧑‍🎓 Student

* View list of available hostels and details.
* Book rooms and track booking status.
* Report maintenance issues with descriptions/images.
* Receive updates or notifications.
* Chat with hostel manager and other students.
* View payment and booking history.

---

### 🗂️ 4. Database Models (MongoDB Collections)

| Model            | Fields                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------- |
| **User**         | name, email, password (hashed), role, contact, hostel_id, room_id, createdAt             |
| **Hostel**       | name, location, description, manager_id, totalRooms, amenities, images                   |
| **Room**         | hostel_id, room_number, type, capacity, price, occupants[], available_slots              |
| **Booking**      | student_id, hostel_id, room_id, status (pending/approved/rejected), payment_status, date |
| **Issue**        | student_id, hostel_id, room_id, description, images[], status, assigned_to               |
| **Message**      | sender_id, receiver_id, message, timestamp                                               |
| **Payment**      | user_id, booking_id, amount, method, status, date                                        |
| **Notification** | user_id, type, content, read_status, createdAt                                           |

---

### 🧱 5. Core Features by Role

#### 🔹 Admin Features

* Admin Dashboard with analytics (total hostels, users, rooms, occupancy rate).
* Manage all hostels and assign managers.
* View all bookings and issues.
* Approve or deactivate managers.
* System notifications for all users.
* Generate reports (optional extension).

#### 🔹 Hostel Manager Features

* Dashboard with hostel overview (occupancy, room stats, pending bookings).
* Create and manage rooms.
* View and approve student bookings.
* Handle student issues (mark as resolved, assign maintenance staff).
* View hostel revenue summaries.
* Send messages/announcements to hostel members.

#### 🔹 Student Features

* Browse available hostels.
* Filter by price, location, room type.
* Book available rooms.
* View booking status and payment info.
* Report hostel or room issues.
* Chat with manager or peers.
* Receive system notifications (e.g., booking updates, issue status).
* Edit personal profile.

---

### 💬 6. Real-Time Features (Socket.io)

* **Chat System:**

  * Students ↔ Managers ↔ Peers (per hostel)
  * Real-time messaging
  * Read receipts and timestamps
* **Notifications:**

  * Triggered for booking updates, issue status, and announcements.
  * Real-time push updates using Socket.io.

---

### 🎨 7. UI/UX Requirements

#### 🌈 General

* Fully responsive (desktop, tablet, mobile)
* Clean, dashboard-inspired layout (like the one in your uploaded reference)
* Dark/light mode support
* Role-based navigation menus
* Animated transitions (Framer Motion)

#### 📊 Admin Dashboard UI

* Sidebar + Topbar layout
* Stats cards: Total Hostels, Rooms, Bookings, Issues
* Recharts graphs for occupancy trends
* Table for hostel list with CRUD actions

#### 🧑‍💼 Manager Dashboard UI

* Room list with occupancy counters
* Booking requests table
* Issue management section
* Quick message/chat panel

#### 🧑‍🎓 Student Dashboard UI

* Hostel catalog (grid view)
* Booking details section
* Issue reporting modal
* Chat section (live)
* Notifications panel

---

### 🔐 8. Authentication & Security

* JWT-based authentication.
* Role-based route protection (frontend + backend).
* Password hashing using bcrypt.
* Input sanitization (to prevent injection attacks).
* Secure CORS and Helmet middleware.

---

### 🔄 9. System Flow

1. **User Registration**

   * Student/Manager/Admin signup (role selection).
   * Email & password stored securely.
   * JWT issued upon login.

2. **Hostel Management**

   * Admin creates hostels and assigns managers.
   * Managers add rooms and manage capacity.

3. **Booking Flow**

   * Student requests room → Manager approves/rejects → Booking confirmed → Payment (optional).

4. **Issue Reporting**

   * Student reports → Manager reviews → Marks as resolved.

5. **Communication**

   * Chat via Socket.io (real-time).
   * Notifications for every important event.

6. **Analytics**

   * Admin dashboard visualizes key metrics (occupancy, total users, etc.).

---

### 🧠 10. Future Enhancements (Optional)

* Payment integration (Stripe, Paystack).
* File upload (Cloudinary for images).
* Email verification and password reset.
* Multi-hostel comparison and rating.
* AI-powered room recommendation.

---

### 🧩 11. Folder Structure Overview

**Backend**

```
backend/
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── utils/
└── server.js
```

**Frontend**

```
frontend/
├── src/
│   ├── components/
│   ├── context/
│   ├── layouts/
│   ├── pages/
│   ├── routes/
│   └── utils/
```

---

### 🚀 12. Deployment Targets

* **Frontend:** Netlify or Vercel
* **Backend:** Render or Railway
* **Database:** MongoDB Atlas
* **Socket:** Same backend instance or dedicated service.

---

### ✅ 13. Success Criteria

* Fully functional role-based system.
* Responsive and modern interface.
* Real-time updates for chat and notifications.
* Secure authentication.
* Data persistence with MongoDB.
* Seamless user experience across roles.

