// backend/mailer.js
require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS, // Use your 16-character Gmail App Password
  },
});

async function sendMail(subject, text, attachments = []) {
  try {
    await transporter.sendMail({
      from: `"SEWA App" <${process.env.GMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL,
      subject,
      text,
      attachments, // array of { filename, path }
    });
    console.log('✅ Email sent successfully');
  } catch (error) {
    console.error('❌ Error sending email:', error.message);
  }
}

module.exports = sendMail;


