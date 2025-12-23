# Quick Start Guide - Student Dashboard

## 🚀 Quick Setup & Testing

### 1. Start the Backend
```bash
cd backend
npm start
```
The backend should run on `http://localhost:5000`

### 2. Start the Frontend
```bash
cd frontend
npm start
```
The frontend should run on `http://localhost:3000`

---

## 🧪 Testing the Student Dashboard

### Step 1: Create a Student Account
1. Navigate to `http://localhost:3000/register`
2. Fill in the registration form:
   - Name: Test Student
   - Email: student@test.com
   - Password: password123
   - **Role**: Student (important!)
3. Click "Register"

### Step 2: Login
1. Navigate to `http://localhost:3000/login` (or it redirects automatically)
2. Login with:
   - Email: student@test.com
   - Password: password123
3. Upon successful login, you'll be **automatically redirected** to `/student-dashboard`

### Step 3: Explore Hostels
You should now see the **Hostel Explorer** page with:

#### Test the Filters:
- **Search**: Type a hostel name in the search box
- **School Filter**: Select a state from the dropdown
- **Location Filter**: Select a city from the dropdown
- **Price Range**: Drag the sliders to set min/max price
- **Reset**: Click "Reset Filters" to clear all

#### Test Hostel Cards:
- **View Rooms**: Click on any hostel to see available rooms
- **Add to Selection**: Click the green "Add" button
  - Button should change to red "Remove"
  - A "Selected" badge should appear on the card
- **Remove from Selection**: Click "Remove" to remove from selection

### Step 4: My Selection (Cart)
1. Click on the **"My Selection"** tab in the navigation
2. You should see all hostels you added
3. Each hostel shows:
   - Available rooms with details
   - Price per room
   - Capacity and available slots

#### Test Booking:
1. Click **"Book This Room"** on any room
2. A modal opens with a booking form
3. Fill in:
   - **Check-in Date**: Select a future date
   - **Duration**: Select number of months
   - **Special Requests**: (Optional) Add any notes
4. Review the pricing summary
5. Click **"Confirm Booking"**
6. You should be redirected to **My Bookings**

### Step 5: My Bookings
1. You should see your newly created booking in the "Current Booking" section
2. The booking shows:
   - Hostel and room details
   - Check-in and check-out dates
   - Total amount and security deposit
   - Payment status (should be "Pending")
   - A countdown timer (48 hours to pay)
3. Scroll down to see "Booking History"

#### Test Cancel Booking:
1. Click **"Cancel Booking"**
2. Confirm the cancellation
3. The booking status should update

### Step 6: Test Navigation
Click through all tabs:
- ✅ **All Hostels** - Hostel Explorer
- ✅ **My Selection** - Cart page
- ✅ **My Bookings** - Booking history
- ✅ **Messages** - (existing component)
- ✅ **Report Issue** - (existing component)
- ✅ **Settings** - (existing component)

### Step 7: Test Logout
1. Click on your profile picture/name in the top-right
2. Click **"Logout"** from the dropdown
3. Confirm logout
4. You should be redirected to the login page
5. Your token should be cleared

---

## 🎯 Expected Behavior

### Hostel Explorer
- ✅ Shows all active hostels with available rooms
- ✅ Filters work in real-time
- ✅ Cards have hover effects
- ✅ Selection status updates immediately
- ✅ Room modal shows all available rooms

### My Selection
- ✅ Shows all selected hostels
- ✅ Displays available rooms for each
- ✅ Remove button works
- ✅ Booking modal opens correctly
- ✅ Form validation works
- ✅ Booking creates successfully

### My Bookings
- ✅ Shows active booking (if exists)
- ✅ Shows booking history
- ✅ Countdown timer works
- ✅ Cancel booking works
- ✅ Status badges are color-coded

### Navigation
- ✅ Tab highlighting works
- ✅ Routes change correctly
- ✅ Mobile responsive
- ✅ Logout works

---

## 🐛 Common Issues & Solutions

### Issue: No hostels showing
**Solution**: 
- Make sure backend is running
- Check if there are hostels in the database
- Open browser console for errors

### Issue: Cannot add to selection
**Solution**:
- Ensure you're logged in as a student
- Check browser console for errors
- Verify backend routes are working

### Issue: Booking fails
**Solution**:
- Make sure room is available
- Check if check-in date is valid (future date)
- Verify booking data in browser console

### Issue: Logout doesn't work
**Solution**:
- Clear browser localStorage manually
- Check browser console for errors
- Hard refresh the page (Ctrl+Shift+R)

---

## 📊 API Endpoints to Test

You can test these endpoints using Postman or cURL:

### Get Hostels
```bash
GET http://localhost:5000/api/v1/hostels
```

### Get Selections (requires auth)
```bash
GET http://localhost:5000/api/v1/selections
Authorization: Bearer YOUR_TOKEN
```

### Add to Selection (requires auth)
```bash
POST http://localhost:5000/api/v1/selections
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "hostel_id": "HOSTEL_ID_HERE"
}
```

### Create Booking (requires auth)
```bash
POST http://localhost:5000/api/v1/bookings
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "hostel_id": "HOSTEL_ID",
  "room_id": "ROOM_ID",
  "booking_dates": {
    "check_in": "2025-11-01",
    "check_out": "2026-01-01",
    "duration_months": 2
  }
}
```

---

## 🎨 Visual Testing Checklist

### Desktop (1920x1080)
- [ ] Hostel grid shows 3 columns
- [ ] Filters fit in one row
- [ ] Navigation tabs are visible
- [ ] Cards have proper spacing
- [ ] Modals are centered

### Tablet (768x1024)
- [ ] Hostel grid shows 2 columns
- [ ] Filters stack properly
- [ ] Navigation is readable
- [ ] Cards resize correctly

### Mobile (375x667)
- [ ] Hostel grid shows 1 column
- [ ] Filters stack vertically
- [ ] Navigation scrolls horizontally
- [ ] Buttons are touch-friendly
- [ ] Text is readable

---

## 🎯 Feature Checklist

### Hostel Explorer
- [ ] Search by name works
- [ ] Filter by school works
- [ ] Filter by location works
- [ ] Price range slider works
- [ ] Reset filters works
- [ ] Add to selection works
- [ ] Remove from selection works
- [ ] View rooms modal works
- [ ] Room details are accurate

### My Selection
- [ ] Shows selected hostels
- [ ] Displays available rooms
- [ ] Remove button works
- [ ] Booking modal opens
- [ ] Form validation works
- [ ] Auto-calculate dates work
- [ ] Pricing summary correct
- [ ] Booking confirmation works

### My Bookings
- [ ] Active booking displays
- [ ] Booking history shows
- [ ] Countdown timer works
- [ ] Status badges correct
- [ ] Cancel booking works
- [ ] Upload button present

### Navigation
- [ ] All tabs work
- [ ] Active tab highlighted
- [ ] Logo links to home
- [ ] User menu works
- [ ] Logout works
- [ ] Mobile menu works

---

## 📝 Test Data Needed

For thorough testing, you'll need:

### Hostels
- At least 5-10 hostels in different locations
- Various price ranges
- Multiple room types

### Rooms
- Several rooms per hostel
- Different capacities
- Available and unavailable rooms

### Users
- 1 student account
- (Optional) 1 manager account
- (Optional) 1 admin account

---

## 🎉 Success Criteria

The implementation is successful if:

1. ✅ Student can browse hostels
2. ✅ Filters work correctly
3. ✅ Selection system works
4. ✅ Booking flow is smooth
5. ✅ Navigation is intuitive
6. ✅ Logout works properly
7. ✅ Mobile responsive
8. ✅ No console errors
9. ✅ Beautiful UI
10. ✅ Fast loading

---

## 🚀 Next Steps

After testing:

1. **Add Sample Data**: Create hostels and rooms in the database
2. **Test Edge Cases**: Try invalid inputs, network failures
3. **Performance Test**: Load test with many hostels
4. **Mobile Test**: Test on real mobile devices
5. **User Testing**: Get feedback from real students

---

## 📞 Need Help?

If you encounter issues:
1. Check browser console for errors
2. Check network tab for failed requests
3. Verify backend logs
4. Review the `STUDENT_DASHBOARD_GUIDE.md` for detailed documentation

---

**Happy Testing! 🎉**

