const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_management', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  password: String,
  role: String,
  hostel_id: String,
  contact: {
    phone: String,
    address: String
  },
  is_active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

async function createAdmin() {
  try {
    console.log('🔐 Creating Admin Account...\n');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'admin@hostel.com' });
    if (existingAdmin) {
      console.log('ℹ️  Admin account already exists!');
      console.log('📧 Email: admin@hostel.com');
      console.log('🔑 Password: admin123');
      console.log('🌐 Admin Dashboard: http://localhost:3000/admin/dashboard');
      mongoose.connection.close();
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash('admin123', 10);

    // Create admin user
    const admin = new User({
      name: 'System Administrator',
      email: 'admin@hostel.com',
      password: hashedPassword,
      role: 'admin',
      contact: {
        phone: '1234567890',
        address: 'Administrative Office'
      },
      is_active: true
    });

    await admin.save();

    console.log('✅ Admin account created successfully!');
    console.log('\n📋 Admin Login Credentials:');
    console.log('📧 Email: admin@hostel.com');
    console.log('🔑 Password: admin123');
    console.log('\n🌐 Access URLs:');
    console.log('🔗 Login Page: http://localhost:3000/login');
    console.log('🔗 Admin Dashboard: http://localhost:3000/admin/dashboard');
    console.log('\n📝 Instructions:');
    console.log('1. Go to http://localhost:3000/login');
    console.log('2. Enter email: admin@hostel.com');
    console.log('3. Enter password: admin123');
    console.log('4. You will be redirected to the Admin Dashboard');

  } catch (error) {
    console.error('❌ Error creating admin account:', error.message);
  } finally {
    mongoose.connection.close();
  }
}

createAdmin();
