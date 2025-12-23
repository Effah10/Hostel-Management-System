import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';

// Load environment variables
dotenv.config();

const createManagerAccount = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hostel_management', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Check if manager already exists
    const existingManager = await User.findOne({ email: 'manager@hostelhub.com' });
    
    if (existingManager) {
      console.log('⚠️  Manager account already exists!');
      console.log('\n📧 Email: manager@hostelhub.com');
      console.log('🔑 Password: Manager@123');
      console.log('👤 Role: manager');
      await mongoose.disconnect();
      return;
    }

    // Create manager account
    const manager = await User.create({
      name: 'Hostel Manager',
      email: 'manager@hostelhub.com',
      password: 'Manager@123',
      role: 'manager',
      contact: {
        phone: '+1234567890',
        address: 'Manager Office, Hostel Hub HQ'
      },
      is_active: true
    });

    console.log('\n✅ Manager account created successfully!\n');
    console.log('='.repeat(50));
    console.log('📧 Email: manager@hostelhub.com');
    console.log('🔑 Password: Manager@123');
    console.log('👤 Role: manager');
    console.log('🆔 User ID:', manager._id);
    console.log('='.repeat(50));
    console.log('\n💡 You can now login with these credentials!');
    console.log('🌐 Navigate to: http://localhost:3000/login\n');

    // Disconnect from MongoDB
    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating manager account:', error);
    process.exit(1);
  }
};

createManagerAccount();

