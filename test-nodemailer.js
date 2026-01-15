const nodemailer = require('nodemailer');
require('dotenv').config({ path: './backend/.env' });

console.log('🧪 Testing Nodemailer Configuration');
console.log('=====================================\n');

// Check environment variables
console.log('Environment Variables:');
console.log('GMAIL_USER:', process.env.GMAIL_USER || '❌ MISSING');
console.log('GMAIL_PASS:', process.env.GMAIL_PASS ? '✅ Set' : '❌ MISSING');
console.log('ADMIN_EMAIL:', process.env.ADMIN_EMAIL || '❌ MISSING');
console.log('');

if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) {
  console.log('❌ Missing email credentials!');
  console.log('Please run: node setup-email.js');
  process.exit(1);
}

// Create transporter
const transporter = nodemailer.createTransporter({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

async function testEmail() {
  try {
    console.log('🔍 Verifying email transporter...');
    await transporter.verify();
    console.log('✅ Email transporter is ready!\n');
    
    console.log('📧 Sending test email...');
    const testEmail = {
      from: `"SEWA Alerts" <${process.env.GMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL || process.env.GMAIL_USER,
      subject: 'SEWA Test - Unclassified Incident Notification',
      text: `This is a test email to verify that SEWA email notifications are working.

Details:
- Date: ${new Date().toLocaleDateString()}
- Time: ${new Date().toLocaleTimeString()}
- Location: Test Location
- Reporter: Test Phone Number

If you receive this email, your SEWA system is properly configured to send email notifications for unclassified incidents!`,
    };
    
    const info = await transporter.sendMail(testEmail);
    console.log('✅ Test email sent successfully!');
    console.log(`📧 Message ID: ${info.messageId}`);
    console.log(`📬 Sent to: ${testEmail.to}`);
    console.log('\n🎉 Your email notifications are working!');
    
  } catch (error) {
    console.error('❌ Email test failed:', error.message);
    
    if (error.code === 'EAUTH') {
      console.log('\n💡 Authentication Error - Possible solutions:');
      console.log('1. Make sure you\'re using a Gmail App Password, not your regular password');
      console.log('2. Enable 2-Factor Authentication on your Gmail account');
      console.log('3. Generate a new App Password at: https://myaccount.google.com/apppasswords');
      console.log('4. Make sure the Gmail address is correct');
    } else if (error.code === 'ECONNECTION') {
      console.log('\n💡 Connection Error - Check your internet connection');
    } else {
      console.log('\n💡 Error details:', error);
    }
  }
}

testEmail();
















