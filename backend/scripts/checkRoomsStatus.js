import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';

// Load environment variables
dotenv.config();

const checkRoomsStatus = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hostel_management', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Get all approved hostels
    const approvedHostels = await Hostel.find({ 
      approval_status: 'approved',
      is_active: true 
    });
    console.log(`\n📋 Approved hostels: ${approvedHostels.length}`);
    approvedHostels.forEach(h => {
      console.log(`   - ${h.name} (ID: ${h._id})`);
    });

    const approvedHostelIds = approvedHostels.map(h => h._id.toString());

    // Get all rooms
    const allRooms = await Room.find({});
    console.log(`\n📋 Total rooms in database: ${allRooms.length}`);

    // Categorize rooms
    const validRooms = [];
    const orphanedRooms = [];

    for (const room of allRooms) {
      const hostelId = room.hostel_id?.toString() || room.hostel_id;
      if (hostelId && approvedHostelIds.includes(hostelId)) {
        validRooms.push(room);
      } else {
        orphanedRooms.push(room);
        const hostel = await Hostel.findById(hostelId);
        console.log(`   ⚠️  Orphaned room: ${room.room_number} (Hostel: ${hostel?.name || 'NOT FOUND'} - ID: ${hostelId || 'missing'})`);
      }
    }

    console.log(`\n✅ Valid rooms (from approved hostels): ${validRooms.length}`);
    console.log(`❌ Orphaned/invalid rooms: ${orphanedRooms.length}`);

    if (orphanedRooms.length > 0) {
      console.log(`\n🗑️  Deleting ${orphanedRooms.length} orphaned rooms...`);
      const orphanedRoomIds = orphanedRooms.map(r => r._id);
      const result = await Room.deleteMany({ _id: { $in: orphanedRoomIds } });
      console.log(`✅ Deleted ${result.deletedCount} orphaned rooms`);
    }

    // Show final count
    const finalRoomCount = await Room.countDocuments();
    console.log(`\n📊 Final room count: ${finalRoomCount}`);

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

checkRoomsStatus();

