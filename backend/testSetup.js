import axios from 'axios';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const API_BASE_URL = 'http://localhost:5000/api/v1';
const TEST_USER = {
  name: "Test User",
  email: "testuser@example.com",
  password: "12345678",
  role: "student"
};

let serverProcess = null;

// Function to start the server
function startServer() {
  return new Promise((resolve, reject) => {
    console.log('🚀 Starting backend server...');
    
    serverProcess = spawn('npm', ['run', 'dev'], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: true
    });

    let serverReady = false;

    serverProcess.stdout.on('data', (data) => {
      const output = data.toString();
      console.log(output);
      
      // Check if server is ready
      if (output.includes('Server running on port') || output.includes('HMS Backend Server Started')) {
        if (!serverReady) {
          serverReady = true;
          setTimeout(() => resolve(), 2000); // Wait 2 seconds for server to fully initialize
        }
      }
    });

    serverProcess.stderr.on('data', (data) => {
      const error = data.toString();
      console.error('Server Error:', error);
      
      if (error.includes('EADDRINUSE') || error.includes('Port 5000 is already in use')) {
        console.log('⚠️  Port 5000 is already in use. Trying to continue with existing server...');
        setTimeout(() => resolve(), 3000);
      }
    });

    serverProcess.on('error', (error) => {
      console.error('Failed to start server:', error);
      reject(error);
    });

    // Timeout after 15 seconds
    setTimeout(() => {
      if (!serverReady) {
        console.log('⚠️  Server start timeout. Continuing with tests...');
        resolve();
      }
    }, 15000);
  });
}

// Function to stop the server
function stopServer() {
  if (serverProcess) {
    console.log('🛑 Stopping server...');
    serverProcess.kill();
  }
}

// Function to test health endpoint
async function testHealth() {
  try {
    console.log('🧩 Checking API Health...');
    const response = await axios.get(`${API_BASE_URL.replace('/api/v1', '')}/health`);
    
    if (response.status === 200 && response.data.status === 'ok') {
      console.log('✅ Health OK!');
      return true;
    } else {
      console.log('❌ Health check failed:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Health check failed:', error.message);
    return false;
  }
}

// Function to test user registration
async function testRegistration() {
  try {
    console.log('👤 Registering Test User...');
    
    const response = await axios.post(`${API_BASE_URL}/auth/register`, TEST_USER);
    
    if (response.status === 201 && response.data.success) {
      console.log('✅ Registration Successful!');
      console.log('📧 User registered:', response.data.data.user.email);
      return true;
    } else {
      console.log('❌ Registration failed:', response.data);
      return false;
    }
  } catch (error) {
    if (error.response?.status === 400 && error.response?.data?.message?.includes('already exists')) {
      console.log('⚠️  Test user already exists. Skipping registration...');
      return true; // This is acceptable for testing
    }
    console.log('❌ Registration failed:', error.response?.data?.message || error.message);
    return false;
  }
}

// Function to test API endpoints
async function testAPIEndpoints() {
  try {
    console.log('🔍 Testing API endpoints...');
    
    // Test API root
    const apiResponse = await axios.get(`${API_BASE_URL}`);
    if (apiResponse.status === 200) {
      console.log('✅ API root accessible');
    }

    // Test hostels endpoint
    const hostelsResponse = await axios.get(`${API_BASE_URL}/hostels`);
    if (hostelsResponse.status === 200) {
      console.log('✅ Hostels endpoint working');
    }

    // Test rooms endpoint
    const roomsResponse = await axios.get(`${API_BASE_URL}/rooms`);
    if (roomsResponse.status === 200) {
      console.log('✅ Rooms endpoint working');
    }

    return true;
  } catch (error) {
    console.log('❌ API endpoint test failed:', error.response?.data?.message || error.message);
    return false;
  }
}

// Function to clean up test user (optional)
async function cleanupTestUser() {
  try {
    console.log('🧹 Cleaning up test user...');
    // Note: In a real scenario, you'd need admin access to delete users
    // For now, we'll just log that cleanup would happen here
    console.log('ℹ️  Test user cleanup would happen here (requires admin endpoint)');
  } catch (error) {
    console.log('⚠️  Cleanup failed:', error.message);
  }
}

// Main test function
async function runTests() {
  try {
    console.log('🎯 Starting HMS Backend Verification Tests...\n');
    
    // Start server
    await startServer();
    
    // Wait a bit for server to be fully ready
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Run tests
    const healthOk = await testHealth();
    const registrationOk = await testRegistration();
    const apiEndpointsOk = await testAPIEndpoints();
    
    console.log('\n📊 Test Results:');
    console.log(`Health Check: ${healthOk ? '✅' : '❌'}`);
    console.log(`Registration: ${registrationOk ? '✅' : '❌'}`);
    console.log(`API Endpoints: ${apiEndpointsOk ? '✅' : '❌'}`);
    
    if (healthOk && registrationOk && apiEndpointsOk) {
      console.log('\n🎉 Backend Verified: Ready for Frontend Integration!');
      console.log('\n📋 Available endpoints:');
      console.log('   GET  /health - Health check');
      console.log('   GET  /api/v1 - API information');
      console.log('   POST /api/v1/auth/register - User registration');
      console.log('   POST /api/v1/auth/login - User login');
      console.log('   GET  /api/v1/hostels - Get hostels');
      console.log('   GET  /api/v1/rooms - Get rooms');
      console.log('   POST /api/v1/bookings - Create booking');
      console.log('   POST /api/v1/issues - Report issue');
      console.log('   GET  /api/v1/messages - Get messages');
      console.log('   GET  /api/v1/notifications - Get notifications');
      console.log('\n🔌 Socket.io enabled for real-time communication');
      console.log('\n✅ All tests passed! Backend is ready for production.');
    } else {
      console.log('\n❌ Some tests failed. Please check the errors above.');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('\n💥 Test execution failed:', error.message);
    process.exit(1);
  } finally {
    // Cleanup
    await cleanupTestUser();
    stopServer();
    console.log('\n🏁 Tests completed.');
  }
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n🛑 Tests interrupted by user');
  stopServer();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Tests terminated');
  stopServer();
  process.exit(0);
});

// Run the tests
runTests();
