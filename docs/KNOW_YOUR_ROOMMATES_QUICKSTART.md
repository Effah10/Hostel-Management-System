# Know Your Roommates - Quick Start Guide

## 🚀 **Quick Testing (5 Minutes)**

### **Prerequisites**
- Backend server running on `http://localhost:5000`
- Frontend running on `http://localhost:3000`
- MongoDB connected
- At least 2 student accounts created

---

## **Step 1: Create Test Data (2 minutes)**

### **A. Create Test Students**

**Student 1 - Alice:**
```bash
POST http://localhost:5000/api/v1/auth/register
Content-Type: application/json

{
  "name": "Alice Johnson",
  "email": "alice@student.com",
  "password": "Test@123",
  "role": "student"
}
```

**Student 2 - Bob:**
```bash
POST http://localhost:5000/api/v1/auth/register
Content-Type: application/json

{
  "name": "Bob Smith",
  "email": "bob@student.com",
  "password": "Test@123",
  "role": "student"
}
```

### **B. Create Bookings for Same Room**

1. Login as Alice → Create booking for Room X
2. Login as Bob → Create booking for Room X (same room!)
3. Manager approves both bookings
4. Both bookings marked as `payment_status: confirmed`

**Quick SQL/MongoDB Script:**
```javascript
// In MongoDB shell or script:
db.bookings.updateMany(
  { room_id: ObjectId("YOUR_ROOM_ID") },
  { 
    $set: { 
      status: "approved",
      payment_status: "confirmed" 
    }
  }
);
```

---

## **Step 2: Test Privacy Controls (2 minutes)**

### **As Alice (Student 1):**

1. **Login**: `alice@student.com` / `Test@123`
2. **Go to**: My Bookings
3. **Click**: "Know Your Roommates" button
4. **Observe**: You see Bob's name and avatar, but **NO** email or phone
5. **Privacy Note**: "Contact details hidden by user preference"

### **As Bob (Student 2):**

1. **Login**: `bob@student.com` / `Test@123`
2. **Go to**: Settings → Privacy Tab
3. **Toggle**: "Share contact with roommates" → **ON**
4. **Success Message**: "Contact sharing enabled. Your roommates can now see your contact details."

### **Back to Alice:**

1. **Refresh**: My Bookings page
2. **Click**: "Know Your Roommates" again
3. **Observe**: Now you see Bob's **email and phone** ✅

---

## **Step 3: Test Manager View (1 minute)**

### **As Manager:**

1. **Login** as manager
2. **API Request**:
```bash
GET http://localhost:5000/api/v1/roommates/hostels/{hostelId}/rooms/{roomId}/roommates
Authorization: Bearer {manager_token}
```

3. **Observe**: See **ALL** contact details for **ALL** students, regardless of their privacy settings ✅

---

## **Step 4: Test Access Control (1 minute)**

### **As Alice (in Room 101):**

Try to view Room 102 roommates:
```bash
GET http://localhost:5000/api/v1/roommates/hostels/{hostelId}/rooms/DIFFERENT_ROOM_ID/roommates
Authorization: Bearer {alice_token}
```

**Expected Response:**
```json
{
  "success": false,
  "message": "Access denied. You are not a resident of this room."
}
```
✅ Correct! Alice can't see other rooms' roommates.

---

## **API Testing with cURL**

### **1. Get Roommates (Student)**
```bash
curl -X GET \
  http://localhost:5000/api/v1/roommates/hostels/YOUR_HOSTEL_ID/rooms/YOUR_ROOM_ID/roommates \
  -H 'Authorization: Bearer YOUR_STUDENT_TOKEN'
```

### **2. Enable Contact Sharing**
```bash
curl -X PATCH \
  http://localhost:5000/api/v1/roommates/users/YOUR_USER_ID/share-contact \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"shareContact": true}'
```

### **3. Get My Roommates (Shortcut)**
```bash
curl -X GET \
  http://localhost:5000/api/v1/roommates/users/me/roommates \
  -H 'Authorization: Bearer YOUR_STUDENT_TOKEN'
```

### **4. Get Privacy Settings**
```bash
curl -X GET \
  http://localhost:5000/api/v1/roommates/users/me/privacy \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

---

## **UI Testing Checklist**

### **Privacy Toggle (Settings)**
- [ ] Toggle starts OFF by default
- [ ] Clicking toggle shows confirmation (if enabling)
- [ ] Success message appears after save
- [ ] Status badge updates (green = enabled, gray = disabled)
- [ ] LocalStorage updates with new setting

### **Roommates Modal**
- [ ] Modal opens when "Know Your Roommates" clicked
- [ ] Room number and type displayed correctly
- [ ] Privacy notice shown at top
- [ ] Roommate cards show avatars or initials
- [ ] "You" badge appears on current user's card
- [ ] Email/phone shown only if roommate shared contact
- [ ] Lock icon shown if contact hidden
- [ ] "Message" button works (redirects to chat)
- [ ] Close button closes modal
- [ ] Empty state shown if no other roommates

### **My Bookings Page**
- [ ] "Know Your Roommates" button visible for confirmed bookings
- [ ] Button hidden for pending/cancelled bookings
- [ ] Button styled correctly (blue border, white bg)
- [ ] Button responsive (stacks on mobile)

---

## **Common Issues & Solutions**

### **Issue: "Room not found"**
**Solution**: Verify the room exists and belongs to the hostel.
```javascript
db.rooms.findOne({ _id: ObjectId("YOUR_ROOM_ID"), hostel_id: ObjectId("YOUR_HOSTEL_ID") })
```

### **Issue: "Access denied. You are not a resident of this room."**
**Solution**: Verify the user has a confirmed booking for that room.
```javascript
db.bookings.findOne({
  student_id: ObjectId("USER_ID"),
  room_id: ObjectId("ROOM_ID"),
  status: "approved",
  payment_status: "confirmed"
})
```

### **Issue: Roommates not showing**
**Solution**: Check room's occupants array is populated.
```javascript
db.rooms.updateOne(
  { _id: ObjectId("ROOM_ID") },
  { $push: { occupants: ObjectId("STUDENT_ID") } }
)
```

### **Issue: Privacy toggle not saving**
**Solution**: Check API response for errors. Verify user ID matches logged-in user.
```javascript
// Check user has correct ID
const user = JSON.parse(localStorage.getItem('user'));
console.log('User ID:', user.id);
```

---

## **Database Verification**

### **Check User Privacy Settings**
```javascript
db.users.find({ email: "alice@student.com" }, { shareContact: 1, contactVisibility: 1 })
```

**Expected:**
```javascript
{
  "_id": ObjectId("..."),
  "shareContact": false,  // Default
  "contactVisibility": "managers_only"  // Default
}
```

### **Check Room Occupants**
```javascript
db.rooms.findOne({ room_number: "101" }, { occupants: 1 })
```

**Expected:**
```javascript
{
  "_id": ObjectId("..."),
  "occupants": [
    ObjectId("alice_id"),
    ObjectId("bob_id")
  ]
}
```

### **Check Bookings**
```javascript
db.bookings.find({ 
  room_id: ObjectId("ROOM_ID"),
  status: "approved",
  payment_status: "confirmed"
}).pretty()
```

---

## **Frontend Console Testing**

Open browser console and run:

```javascript
// Test API directly from browser
const testRoommates = async () => {
  const token = localStorage.getItem('token');
  const hostelId = 'YOUR_HOSTEL_ID';
  const roomId = 'YOUR_ROOM_ID';
  
  const response = await fetch(
    `http://localhost:5000/api/v1/roommates/hostels/${hostelId}/rooms/${roomId}/roommates`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }
  );
  
  const data = await response.json();
  console.log('Roommates:', data);
};

testRoommates();
```

```javascript
// Toggle privacy
const togglePrivacy = async (enable) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user'));
  
  const response = await fetch(
    `http://localhost:5000/api/v1/roommates/users/${user.id}/share-contact`,
    {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ shareContact: enable })
    }
  );
  
  const data = await response.json();
  console.log('Privacy updated:', data);
};

// Enable sharing
togglePrivacy(true);

// Disable sharing
togglePrivacy(false);
```

---

## **Expected Behavior Summary**

| Scenario | Expected Result |
|----------|----------------|
| Student A views roommates, Student B privacy OFF | ❌ No contact shown |
| Student A views roommates, Student B privacy ON | ✅ Contact shown |
| Student B disables privacy | ❌ Contact immediately hidden |
| Manager views roommates | ✅ Always sees all contacts |
| Student tries to view different room | ❌ 403 Forbidden |
| Student with no roommates | ℹ️ "No other roommates yet" |
| Student enables privacy | ✅ Success message, toggle turns blue |
| Student disables privacy | ✅ Success message, toggle turns gray |

---

## **Performance Testing**

### **API Response Times**

```bash
# Test GET roommates endpoint
time curl -X GET \
  http://localhost:5000/api/v1/roommates/hostels/{hostelId}/rooms/{roomId}/roommates \
  -H 'Authorization: Bearer {token}'
```

**Expected**: < 200ms

```bash
# Test PATCH privacy endpoint
time curl -X PATCH \
  http://localhost:5000/api/v1/roommates/users/{userId}/share-contact \
  -H 'Authorization: Bearer {token}' \
  -H 'Content-Type: application/json' \
  -d '{"shareContact": true}'
```

**Expected**: < 150ms

---

## **Security Testing**

### **Test 1: Unauthorized Access**
```bash
# No token
curl -X GET \
  http://localhost:5000/api/v1/roommates/hostels/{hostelId}/rooms/{roomId}/roommates
```
**Expected**: 401 Unauthorized ✅

### **Test 2: Invalid Token**
```bash
curl -X GET \
  http://localhost:5000/api/v1/roommates/hostels/{hostelId}/rooms/{roomId}/roommates \
  -H 'Authorization: Bearer INVALID_TOKEN'
```
**Expected**: 401 Unauthorized ✅

### **Test 3: Accessing Other User's Privacy**
```bash
# Alice tries to update Bob's privacy
curl -X PATCH \
  http://localhost:5000/api/v1/roommates/users/BOB_ID/share-contact \
  -H 'Authorization: Bearer ALICE_TOKEN' \
  -d '{"shareContact": true}'
```
**Expected**: 403 Forbidden ✅

---

## **🎉 Success Criteria**

All checkboxes should be ✅:

**Backend:**
- [ ] API endpoints respond correctly
- [ ] Privacy filtering works (students only see shared contacts)
- [ ] Managers see all contacts
- [ ] Access control prevents viewing other rooms
- [ ] Input validation rejects invalid data
- [ ] Audit logs show privacy changes

**Frontend:**
- [ ] Modal displays roommates correctly
- [ ] Privacy toggle works in settings
- [ ] "Know Your Roommates" button appears on confirmed bookings
- [ ] Privacy badges show correct status
- [ ] Message button redirects to chat
- [ ] Empty states handled gracefully
- [ ] Loading states shown
- [ ] Error messages displayed

**Integration:**
- [ ] Changes in settings immediately reflect in modal
- [ ] Multiple students can view same room
- [ ] Managers have unrestricted access
- [ ] Non-occupants are denied access

---

## **🚀 Ready to Test!**

Follow the steps above and verify all features work correctly. If you encounter any issues, check the "Common Issues & Solutions" section.

**Estimated Testing Time**: 10-15 minutes for complete verification

**Documentation**: See `KNOW_YOUR_ROOMMATES_FEATURE.md` for full technical details.

Happy testing! 🎉


