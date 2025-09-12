// ------------------------------
// testEmail.js
// ------------------------------

const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

// 1️⃣ Define .env path
const envPath = path.join(__dirname, '.env');

// 2️⃣ Check if .env exists
console.log('Full path of .env:', envPath);
if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found. Make sure it exists in the backend folder.');
  process.exit(1);
}
console.log('✅ .env file found');

// 3️⃣ Load environment variables from .env
dotenv.config({ path: envPath, override: true });

// 4️⃣ Debug environment variables
console.log("GMAIL_USER:", process.env.GMAIL_USER || 'undefined');
console.log("GMAIL_PASS present?", process.env.GMAIL_PASS ? "Yes" : "No");
console.log("ADMIN_EMAIL:", process.env.ADMIN_EMAIL || 'undefined');

// 5️⃣ Ensure all required env variables exist
if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS || !process.env.ADMIN_EMAIL) {
  console.error('❌ Missing one or more required environment variables. Check your .env file.');
  process.exit(1);
}

// 6️⃣ Function to send test email
async function sendTestEmail() {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS, // Must be a Gmail App Password
      },
    });

    const mailOptions = {
      from: `"SEWA App" <${process.env.GMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL,
      subject: '✅ Test Email from SEWA App',
      text: 'This is a test email to confirm your Gmail setup is working.',
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent successfully:', info.response);
  } catch (err) {
    console.error('❌ Error sending email:', err.message);
  }
}

// 7️⃣ Run the test
sendTestEmail();



