import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';

// Load environment variables
dotenv.config();

const cleanupUnknownHostels = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hostel_management', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // First, list all hostels to see what we have
    const allHostels = await Hostel.find({});
    console.log(`\n📋 Total hostels in database: ${allHostels.length}`);
    allHostels.forEach((hostel, index) => {
      console.log(`   ${index + 1}. "${hostel.name || '(No name)'}" (ID: ${hostel._id})`);
    });

    // Find hostels with "unknown" in name (case insensitive) or missing/invalid names
    const unknownHostels = await Hostel.find({
      $or: [
        { name: { $regex: /unknown/i } },
        { name: { $exists: false } },
        { name: null },
        { name: '' },
        { name: { $regex: /^test/i } }, // Also remove test hostels
        { name: { $regex: /^temp/i } },  // And temp hostels
        { name: { $regex: /^hostel\s*\d+$/i } }, // "Hostel 1", "Hostel 2", etc (generic names)
        { manager_id: { $exists: false } }, // Hostels without managers
        { manager_id: null } // Hostels with null managers
      ]
    });

    console.log(`\n📋 Found ${unknownHostels.length} unknown/invalid hostels to delete:`);
    unknownHostels.forEach(hostel => {
      console.log(`   - ${hostel.name || '(No name)'} (ID: ${hostel._id})`);
    });

    if (unknownHostels.length === 0) {
      console.log('\n✅ No unknown hostels found. Database is clean!');
      await mongoose.disconnect();
      return;
    }

    // Get all hostel IDs to delete
    const hostelIds = unknownHostels.map(h => h._id);

    // Count related data
    const roomsCount = await Room.countDocuments({ hostel_id: { $in: hostelIds } });
    const bookingsCount = await Booking.countDocuments({ hostel_id: { $in: hostelIds } });

    console.log(`\n📊 Related data to be affected:`);
    console.log(`   - Rooms: ${roomsCount}`);
    console.log(`   - Bookings: ${bookingsCount}`);

    // Delete related rooms
    if (roomsCount > 0) {
      const roomsResult = await Room.deleteMany({ hostel_id: { $in: hostelIds } });
      console.log(`\n🗑️  Deleted ${roomsResult.deletedCount} rooms`);
    }

    // Delete related bookings
    if (bookingsCount > 0) {
      const bookingsResult = await Booking.deleteMany({ hostel_id: { $in: hostelIds } });
      console.log(`🗑️  Deleted ${bookingsResult.deletedCount} bookings`);
    }

    // Delete the hostels
    const result = await Hostel.deleteMany({ _id: { $in: hostelIds } });
    console.log(`\n✅ Successfully deleted ${result.deletedCount} unknown/invalid hostels`);

    // Show remaining hostels count
    const remainingHostels = await Hostel.countDocuments();
    console.log(`\n📊 Remaining hostels in database: ${remainingHostels}`);

    // Show remaining rooms count
    const remainingRooms = await Room.countDocuments();
    console.log(`📊 Remaining rooms in database: ${remainingRooms}`);

    console.log('\n✅ Cleanup completed successfully!');

    // Disconnect from MongoDB
    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
    process.exit(1);
  }
};

cleanupUnknownHostels();

