import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hostel from '../models/Hostel.js';

// Load environment variables
dotenv.config();

const migrateHostelApprovalStatus = async () => {
  try {
    // Connect to MongoDB
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/hostelhub';
    await mongoose.connect(mongoURI);
    console.log('✅ Connected to MongoDB');

    // Find all hostels that don't have approval_status set (or have null/undefined)
    const hostelsToUpdate = await Hostel.find({
      $or: [
        { approval_status: { $exists: false } },
        { approval_status: null },
        { approval_status: undefined }
      ]
    });

    console.log(`📋 Found ${hostelsToUpdate.length} hostels to update`);

    if (hostelsToUpdate.length === 0) {
      console.log('✅ No hostels need updating. All hostels already have approval_status set.');
      await mongoose.connection.close();
      return;
    }

    // Update all hostels to have 'pending' approval status
    const result = await Hostel.updateMany(
      {
        $or: [
          { approval_status: { $exists: false } },
          { approval_status: null },
          { approval_status: undefined }
        ]
      },
      {
        $set: {
          approval_status: 'pending',
          approved_by: null,
          approved_at: null,
          rejection_reason: null
        }
      }
    );

    console.log(`✅ Successfully updated ${result.modifiedCount} hostels to 'pending' approval status`);
    console.log('📝 All existing hostels are now set to pending approval');
    console.log('👨‍💼 Admins can now approve them from the Admin Dashboard');

    // Close connection
    await mongoose.connection.close();
    console.log('✅ Migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during migration:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Run migration
migrateHostelApprovalStatus();
