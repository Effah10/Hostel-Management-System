import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';

// Load environment variables
dotenv.config();

const cleanupOrphanedRooms = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hostel_management', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Get all valid hostel IDs
    const validHostels = await Hostel.find({}).select('_id');
    const validHostelIds = validHostels.map(h => h._id.toString());
    console.log(`\n📋 Found ${validHostelIds.length} valid hostels`);

    // Find rooms with invalid hostel references
    const allRooms = await Room.find({});
    console.log(`\n📋 Total rooms in database: ${allRooms.length}`);

    const orphanedRooms = [];
    for (const room of allRooms) {
      const hostelId = room.hostel_id?.toString() || room.hostel_id;
      if (!hostelId || !validHostelIds.includes(hostelId)) {
        orphanedRooms.push(room);
        console.log(`   ⚠️  Orphaned room: ${room.room_number} (Hostel ID: ${hostelId || 'missing'})`);
      }
    }

    if (orphanedRooms.length === 0) {
      console.log('\n✅ No orphaned rooms found. All rooms have valid hostel references!');
      await mongoose.disconnect();
      return;
    }

    console.log(`\n🗑️  Found ${orphanedRooms.length} orphaned rooms to delete`);

    // Delete orphaned rooms
    const orphanedRoomIds = orphanedRooms.map(r => r._id);
    const result = await Room.deleteMany({ _id: { $in: orphanedRoomIds } });
    
    console.log(`\n✅ Successfully deleted ${result.deletedCount} orphaned rooms`);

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

cleanupOrphanedRooms();

