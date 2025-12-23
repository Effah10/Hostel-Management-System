# Hostel Management System (HMS)

A full-stack platform for managing hostel accommodations. Students can browse and book rooms; managers handle operations; admins oversee users, analytics, and reports. Phase One focuses on scaffolding and planning.

📚 **[View all documentation and guides in the /docs folder](docs/README.md)**

---

## 🎯 Current Development Phase

### Phase 2: ✅ COMPLETE
**Manager Add Hostel Feature**
- Managers can add hostels for free
- Comprehensive form with all necessary fields
- Professional UI with card layouts and animations
- End-to-end tested and production-ready

📖 **Documentation:**
- [Phase 2 Complete Guide](docs/PHASE_2_ADD_HOSTEL_FEATURE.md)
- [Manager Quick Start](docs/MANAGER_ADD_HOSTEL_QUICKSTART.md)
- [Phase 2 Summary](docs/PHASE_2_SUMMARY.md)

---

## Tech Stack
- Frontend: React (Vite), TailwindCSS, shadcn/ui-ready tokens, React Router, React Query, Axios
- Backend: Node.js (Express), MongoDB (Mongoose), Socket.io
- Auth: JWT-based with roles: student, manager, admin
- Deployment (later): Frontend → Netlify/Vercel; Backend → Render/Railway; DB → MongoDB Atlas

## Monorepo Structure
```
HSM/
├─ backend/
│  ├─ server.js
│  ├─ package.json
│  ├─ .env.example
│  ├─ config/
│  │  └─ db.js
│  ├─ controllers/
│  ├─ models/
│  ├─ routes/
│  │  └─ index.js
│  ├─ middlewares/
│  │  └─ auth.js
│  └─ utils/
│     └─ index.js
├─ frontend/
│  ├─ index.html
│  ├─ package.json
│  ├─ .env.example
│  ├─ postcss.config.js
│  ├─ tailwind.config.js
│  └─ src/
│     ├─ main.jsx
│     ├─ App.jsx
│     ├─ index.css
│     ├─ components/
│     ├─ context/
│     │  └─ AuthProvider.jsx
│     ├─ hooks/
│     ├─ layouts/
│     │  └─ BaseLayout.jsx
│     ├─ pages/
│     │  ├─ Home.jsx
│     │  └─ NotFound.jsx
│     ├─ routes/
│     │  └─ AppRouter.jsx
│     └─ services/
│        └─ apiClient.js
└─ .gitignore
```

## Phase One Notes
- Scaffolding only; no business logic yet.
- Healthcheck available at `GET /health` on backend.
- API base path reserved at `/api/v1`.

## Getting Started

### 1) Backend
```
cd backend
npm install
cp .env.example .env
# edit .env with MONGO_URI, JWT_SECRET, CLIENT_URL
npm run dev
```
Backend runs on http://localhost:5000

### 2) Frontend
```
cd frontend
npm install
cp .env.example .env
npm run dev
```
Frontend runs on the Vite dev server (usually http://localhost:5173)

## ✅ Phase Two – Complete (Manager Add Hostel Feature)
- ✅ Manager Dashboard with sidebar navigation
- ✅ Add Hostel form with comprehensive fields
- ✅ Associated School dropdown (15 Ghana universities)
- ✅ Price per Room (monthly and daily)
- ✅ Location selection with Ghana cities
- ✅ Visual amenity selection with icons
- ✅ Multiple image upload (via URLs)
- ✅ Hostel rules customization
- ✅ Manager authentication and hostel linkage
- ✅ Student visibility of added hostels
- ✅ Free for all managers (no payment required)

**Documentation**: See `/docs` folder for Phase 2 guides

## Architecture Overview
- API-first backend with Socket.io for real-time events (tickets, chat, notifications).
- Frontend uses React Query for caching and optimistic updates; Axios client reads token from storage.
- Role-based authorization enforced in backend middleware and exposed via user context on frontend.
# Hostel-Management-System
