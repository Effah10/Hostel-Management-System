import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hostel from '../models/Hostel.js';
import Room from '../models/Room.js';

// Load environment variables
dotenv.config();

const countRoomsPerHostel = async () => {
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

    console.log(`\n📋 Approved hostels: ${approvedHostels.length}\n`);

    let totalRooms = 0;

    for (const hostel of approvedHostels) {
      const roomCount = await Room.countDocuments({ hostel_id: hostel._id });
      totalRooms += roomCount;
      console.log(`   ${hostel.name}: ${roomCount} rooms`);
    }

    console.log(`\n📊 Total rooms across all approved hostels: ${totalRooms}`);

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

countRoomsPerHostel();

