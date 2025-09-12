const nodemailer = require('nodemailer');
require('dotenv').config({ path: './backend/.env' });

console.log('Testing Email Configuration...\n');

// Check environment variables
console.log('Environment Variables:');
console.log('GMAIL_USER:', process.env.GMAIL_USER || '❌ MISSING');
console.log('GMAIL_PASS:', process.env.GMAIL_PASS ? '✅ Set' : '❌ MISSING');
console.log('ADMIN_EMAIL:', process.env.ADMIN_EMAIL || '❌ MISSING (will use GMAIL_USER as fallback)');
console.log('');

// Create transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

// Test email configuration
async function testEmailConfig() {
  try {
    // Verify transporter
    await transporter.verify();
    console.log('✅ Email transporter configuration is valid');
    
    // Test sending email
    const testEmail = {
      from: process.env.GMAIL_USER,
      to: process.env.ADMIN_EMAIL || process.env.GMAIL_USER,
      subject: 'SEWA Email Configuration Test',
      text: 'This is a test email to verify that email notifications for unclassified incidents are working properly.\n\nIf you receive this email, the configuration is correct!',
    };
    
    const info = await transporter.sendMail(testEmail);
    console.log('✅ Test email sent successfully:', info.messageId);
    console.log('📧 Email sent to:', testEmail.to);
    
  } catch (error) {
    console.error('❌ Email configuration test failed:', error.message);
    
    if (error.message.includes('Invalid login')) {
      console.log('\n💡 Troubleshooting tips:');
      console.log('1. Make sure GMAIL_USER is set to your Gmail address');
      console.log('2. Make sure GMAIL_PASS is set to your Gmail App Password (not your regular password)');
      console.log('3. Enable 2-Factor Authentication on your Gmail account');
      console.log('4. Generate an App Password: https://myaccount.google.com/apppasswords');
    }
  }
}

testEmailConfig();

