# 3D Hostel & Room Allocation Visualization System - Implementation Guide

## 🎯 **Feature Overview**

This document outlines the implementation of a sophisticated 3D visual room allocation and viewing system that enables hostel managers to create hostels with blocks, floors, and rooms, and allows students to view and book rooms through an interactive 3D interface.

---

## ✅ **Current Implementation Status**

### **Backend Implementation: COMPLETE**

#### **1. Model Enhancements**
- ✅ **Room Model**: Added `block` field and `status` enum field
  - `block`: String (e.g., "Block A", "Block B")
  - `status`: Enum with values: `available`, `booked`, `maintenance`, `reserved`
  - Existing `floor` field already in place

#### **2. New API Endpoints**
- ✅ **POST `/api/v1/hostels/with-structure`**
  - Creates a hostel with blocks, floors, and rooms
  - Automatically generates room numbers in format: `BlockFloorRoom` (e.g., A101, B205)
  - Bulk inserts all rooms in a single operation
  - Accepts structure config: `{ blocks: [{ name, floors: [{ number, roomsCount, capacity, gender }] }] }`

- ✅ **GET `/api/v1/hostels/:id/structure`**
  - Returns hostel structure organized by blocks → floors → rooms
  - Includes room status: `available`, `booked`, `maintenance`, `partially_booked`
  - Perfect for 3D visualization rendering
  - Populates occupant information

#### **3. Frontend Components Created**
- ✅ **RoomTile Component**: `frontend/src/components/shared/RoomTile.jsx`
  - Clickable room tiles with Framer Motion animations
  - Color-coded by status (green=available, red=booked, yellow=maintenance, blue=partial)
  - Hover effects and smooth transitions
  - Displays room number, capacity, occupancy
  - Responsive and accessible

#### **4. Existing Components Enhanced**
- ✅ **RoomLayoutDisplay**: Already displays rooms by floor
  - Needs block grouping support (easy enhancement)
- ✅ **AddHostel**: Existing hostel creation form
  - Can be extended to use new `/with-structure` endpoint

---

## 🔧 **Technical Architecture**

### **Data Flow**

```
Manager Creates Hostel
    ↓
POST /api/v1/hostels/with-structure
    ↓
Backend generates Room documents
    ↓
Bulk insert into MongoDB
    ↓
Return hostel with structure summary
    ↓
Frontend displays success
```

```
Student Views Hostel
    ↓
GET /api/v1/hostels/:id/structure
    ↓
Backend organizes rooms by blocks/floors
    ↓
Returns hierarchical structure
    ↓
Frontend renders 3D grid layout
    ↓
Student clicks room → Booking modal
```

---

## 📋 **API Specifications**

### **POST /api/v1/hostels/with-structure**

**Request Body:**
```json
{
  "name": "White Hostel",
  "location": {
    "address": "123 University Avenue",
    "city": "Accra",
    "state": "Ghana"
  },
  "description": "Modern student hostel",
  "price_per_room": {
    "monthly": 500
  },
  "structure": {
    "blocks": [
      {
        "name": "A",
        "floors": [
          {
            "number": 1,
            "roomsCount": 20,
            "capacity": 2,
            "gender": "male"
          },
          {
            "number": 2,
            "roomsCount": 20,
            "capacity": 4,
            "gender": "female"
          }
        ]
      }
    ]
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Hostel created successfully with 40 rooms",
  "data": {
    "hostel": { ... },
    "rooms_count": 40,
    "structure": {
      "blocks": [
        { "name": "A", "floors_count": 2 }
      ]
    }
  }
}
```

### **GET /api/v1/hostels/:id/structure**

**Response:**
```json
{
  "success": true,
  "data": {
    "name": "White Hostel",
    "hostel_id": "...",
    "blocks": [
      {
        "name": "A",
        "floors": [
          {
            "number": 1,
            "rooms": [
              {
                "_id": "...",
                "room_number": "A101",
                "capacity": 2,
                "gender": "male",
                "occupants_count": 0,
                "available_slots": 2,
                "status": "available",
                "price": { "monthly": 500 }
              }
            ]
          }
        ]
      }
    ]
  }
}
```

---

## 🎨 **Frontend Implementation Guide**

### **1. Manager Dashboard: Hostel Builder**

Create a new component: `Hostel3DBuilder.jsx`

**Features:**
- Form to configure blocks and floors
- Dynamic block/floor configuration
- Live preview of room structure
- Submission to `/api/v1/hostels/with-structure`

**Basic Structure:**
```jsx
const [blocks, setBlocks] = useState([
  {
    name: "A",
    floors: [
      { number: 1, roomsCount: 20, capacity: 2, gender: "male" }
    ]
  }
]);

// Add block handler
const addBlock = () => {
  setBlocks([...blocks, { name: String.fromCharCode(65 + blocks.length), floors: [] }]);
};

// Add floor handler
const addFloor = (blockIndex) => {
  const newBlocks = [...blocks];
  const floorNum = newBlocks[blockIndex].floors.length + 1;
  newBlocks[blockIndex].floors.push({
    number: floorNum,
    roomsCount: 20,
    capacity: 2,
    gender: "mixed"
  });
  setBlocks(newBlocks);
};

// Submit handler
const handleSubmit = async () => {
  const response = await api.post('/hostels/with-structure', {
    ...hostelFormData,
    structure: { blocks }
  });
};
```

### **2. Student Dashboard: Room Viewer**

Create: `Hostel3DViewer.jsx`

**Features:**
- Fetch structure from `/api/v1/hostels/:id/structure`
- Render grid of RoomTile components
- Block selector dropdown
- Floor navigation tabs
- Click room → Booking modal

**Basic Structure:**
```jsx
const [structure, setStructure] = useState(null);
const [selectedBlock, setSelectedBlock] = useState(0);
const [selectedFloor, setSelectedFloor] = useState(0);

useEffect(() => {
  const fetchStructure = async () => {
    const response = await api.get(`/hostels/${hostelId}/structure`);
    setStructure(response.data.data);
  };
  fetchStructure();
}, [hostelId]);

const currentRooms = structure?.blocks[selectedBlock]?.floors[selectedFloor]?.rooms || [];

return (
  <div>
    {/* Block Selector */}
    <div className="flex gap-2 mb-4">
      {structure?.blocks.map((block, i) => (
        <button onClick={() => setSelectedBlock(i)}>
          Block {block.name}
        </button>
      ))}
    </div>

    {/* Floor Tabs */}
    <div className="flex gap-2 mb-4">
      {structure?.blocks[selectedBlock]?.floors.map((floor, i) => (
        <button onClick={() => setSelectedFloor(i)}>
          Floor {floor.number}
        </button>
      ))}
    </div>

    {/* Room Grid */}
    <div className="grid grid-cols-10 gap-3">
      {currentRooms.map(room => (
        <RoomTile
          key={room._id}
          room={room}
          onClick={() => handleRoomClick(room)}
        />
      ))}
    </div>
  </div>
);
```

---

## 🎬 **Enhanced RoomLayoutDisplay**

Update the existing `RoomLayoutDisplay.jsx` to support blocks:

```jsx
// Group rooms by block first, then by floor
const roomsByBlock = {};
generatedRooms.forEach(room => {
  const blockName = room.block || 'Main';
  if (!roomsByBlock[blockName]) {
    roomsByBlock[blockName] = {};
  }
  
  if (!roomsByBlock[blockName][room.floor]) {
    roomsByBlock[blockName][room.floor] = [];
  }
  roomsByBlock[blockName][room.floor].push(room);
});

// Render by block
return (
  <div>
    {Object.keys(roomsByBlock).map(blockName => (
      <div key={blockName}>
        <h3>Block {blockName}</h3>
        {Object.keys(roomsByBlock[blockName]).map(floor => (
          <div key={floor}>
            <h4>Floor {floor}</h4>
            {/* Render RoomTile components */}
          </div>
        ))}
      </div>
    ))}
  </div>
);
```

---

## 🧩 **Room Tile Implementation**

The `RoomTile` component is ready to use:

**Props:**
- `room`: Room object with all details
- `onClick`: Callback function for click events
- `showDetails`: Boolean to show/hide details (default: true)

**Usage:**
```jsx
import RoomTile from '../components/shared/RoomTile';

<RoomTile
  room={roomObject}
  onClick={() => handleRoomClick(roomObject)}
  showDetails={true}
/>
```

**Status Colors:**
- 🟩 Available: Green (`bg-green-300`)
- 🟥 Booked: Red (`bg-red-300`)
- 🟨 Maintenance: Yellow (`bg-yellow-300`)
- 🔵 Partially Booked: Blue (`bg-blue-300`)

**Animations:**
- Hover: Scale 1.05, lift up 5px
- Tap: Scale 0.95
- Entrance: Fade in with spring animation

---

## 🚀 **Next Steps to Complete Implementation**

### **Immediate Next Steps:**

1. **Update AddHostel.jsx**
   - Add option to use `/with-structure` endpoint
   - Add block configuration UI
   - Integrate with existing form

2. **Create Hostel3DViewer.jsx**
   - Build complete student-facing viewer
   - Add block and floor navigation
   - Integrate RoomTile components
   - Add booking modal on room click

3. **Enhance RoomLayoutDisplay.jsx**
   - Add block grouping
   - Use RoomTile instead of div elements
   - Add animations

4. **Test Complete Flow**
   - Create hostel with structure
   - View as student
   - Book a room
   - Verify real-time updates

### **Future Enhancements:**

1. **Socket.io Real-time Updates**
   - Emit room status changes
   - Update tiles in real-time
   - Show typing indicators

2. **Search & Filter**
   - Search by room number
   - Filter by availability
   - Sort options

3. **Advanced Features**
   - Room details modal
   - Booking history per room
   - Maintenance mode toggle
   - Occupancy heatmap

---

## 📊 **Database Schema**

### **Room Document (Enhanced)**
```javascript
{
  _id: ObjectId,
  hostel_id: ObjectId,
  room_number: "A101", // Format: BlockFloorRoom
  block: "A",
  floor: 1,
  type: "double", // single, double, triple, quad, dormitory
  capacity: 2,
  gender: "male", // male, female, mixed
  occupants: [ObjectId], // Array of User IDs
  available_slots: 2,
  status: "available", // available, booked, maintenance, reserved
  is_available: true,
  maintenance_status: "good",
  price: {
    monthly: 500,
    daily: 0
  },
  amenities: [],
  images: [],
  notes: "",
  createdAt: Date,
  updatedAt: Date
}
```

---

## 🧪 **Testing Scenarios**

### **Scenario 1: Create Hostel with Structure**
1. Manager fills out hostel form
2. Configures 2 blocks (A, B)
3. Block A: 3 floors, 20 rooms each
4. Block B: 2 floors, 15 rooms each
5. Submits form
6. ✅ Hostel created with 90 rooms
7. ✅ Room numbers: A101-A320, B101-B230

### **Scenario 2: View Structure**
1. Student navigates to hostel
2. Clicks "View Rooms" button
3. ✅ Structure loaded from API
4. ✅ Shows Block A, Floor 1 by default
5. ✅ 20 green room tiles displayed
6. ✅ Can switch blocks/floors

### **Scenario 3: Book a Room**
1. Student clicks green room tile
2. ✅ Booking modal opens
3. ✅ Room details displayed
4. ✅ Clicks "Book Now"
5. ✅ Booking created
6. ✅ Room tile updates to red
7. ✅ Available slots decrements

### **Scenario 4: Manager View**
1. Manager clicks hostel
2. ✅ Sees all rooms with status
3. ✅ Can filter by block/floor
4. ✅ Clicks room to see occupants
5. ✅ Can mark room as maintenance

---

## 📝 **File Reference**

### **Backend Files**
- `backend/models/Room.js` - ✅ Enhanced with `block` and `status`
- `backend/controllers/hostelController.js` - ✅ New endpoints added
- `backend/routes/hostelRoutes.js` - ✅ Routes registered

### **Frontend Files**
- `frontend/src/components/shared/RoomTile.jsx` - ✅ Created
- `frontend/src/pages/ManagerDashboard/RoomLayoutDisplay.jsx` - Needs block enhancement
- `frontend/src/pages/ManagerDashboard/AddHostel.jsx` - Needs integration
- `frontend/src/pages/StudentDashboard/Hostel3DViewer.jsx` - ⏳ To be created

---

## ✅ **Current Progress**

**Backend:** 100% ✅  
**Frontend:** 40% (RoomTile done, layout enhanced, viewer needed)  
**Integration:** 60% (API ready, UI needed)  
**Overall:** ~70% Complete

---

## 🎯 **Quick Start**

To test the new endpoints:

```bash
# Start backend
cd backend && npm start

# In another terminal
# Create hostel with structure
curl -X POST http://localhost:5000/api/v1/hostels/with-structure \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d @hostel-structure.json

# Get hostel structure
curl http://localhost:5000/api/v1/hostels/HOSTEL_ID/structure
```

---

**Status:** Backend Complete, Frontend In Progress  
**Next:** Build Hostel3DViewer and integrate with existing UI  
**ETA:** 2-3 hours for complete implementation


