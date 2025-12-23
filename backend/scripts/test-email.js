/**
 * Test Email Configuration Script
 * Run this script to test your email setup: node scripts/test-email.js
 */

import dotenv from 'dotenv';
import { sendEmailVerification, testEmailConfig, verifyEmailConnection } from '../utils/emailService.js';

dotenv.config();

const testEmail = async () => {
  console.log('\n🧪 Testing Email Configuration...\n');
  
  // Test 1: Verify connection
  console.log('Test 1: Verifying email server connection...');
  const connectionOk = await verifyEmailConnection();
  if (!connectionOk) {
    console.log('⚠️  Connection verification failed, but continuing with test...\n');
  }
  
  // Test 2: Send test email
  console.log('Test 2: Sending test email...');
  const testResult = await testEmailConfig();
  
  if (testResult.success) {
    console.log('\n✅ Email test completed successfully!');
    console.log('   Your email configuration is working correctly.\n');
  } else {
    console.log('\n❌ Email test failed!');
    console.log('   Error:', testResult.error);
    console.log('\n📖 Please check EMAIL_SETUP_GUIDE.md for configuration instructions.\n');
  }
  
  // Test 3: Send verification email (if EMAIL_USER is set)
  if (process.env.EMAIL_USER) {
    console.log('Test 3: Sending verification email to', process.env.EMAIL_USER);
    try {
      const testToken = 'test-token-' + Date.now();
      await sendEmailVerification(process.env.EMAIL_USER, testToken, 'Test User');
      console.log('✅ Verification email test completed!\n');
    } catch (error) {
      console.log('❌ Verification email test failed:', error.message, '\n');
    }
  }
};

testEmail().catch(console.error);

