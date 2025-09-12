const path = require('path');
const nodemailer = require('nodemailer');

// Simple rule-based classifier stub
async function classifyIncident(imagePath, metadata = {}) {
  const basename = path.basename(imagePath).toLowerCase();
  let type = 'unknown';

  if (basename.includes('fire')) type = 'fire';
  else if (basename.includes('vet') || basename.includes('animal')) type = 'veterinary_accident';
  else if (basename.includes('traffic') || basename.includes('crash') || basename.includes('accident')) type = 'traffic_accident';
  else if (basename.includes('missing') || basename.includes('lost') || basename.includes('child') || basename.includes('old')) type = 'missing_person';

  // If unknown, send email with full details + image
  if (type === 'unknown') {
    await sendUnknownIncidentEmail(imagePath, metadata);
  }

  return type;
}

// Google Cloud Vision API support
async function classifyIncidentWithGoogle(imagePath, metadata = {}) {
  const vision = require('@google-cloud/vision');
  const client = new vision.ImageAnnotatorClient();

  const [result] = await client.labelDetection(imagePath);
  const labels = result.labelAnnotations.map(label => label.description.toLowerCase());

  let type = 'unknown';
  if (labels.some(l => l.includes('fire') || l.includes('flame') || l.includes('smoke'))) type = 'fire';
  else if (labels.some(l => l.includes('animal') || l.includes('dog') || l.includes('cat') || l.includes('veterinary'))) type = 'veterinary_accident';
  else if (labels.some(l => l.includes('car accident') || l.includes('traffic') || l.includes('crash') || l.includes('vehicle accident'))) type = 'traffic_accident';
  else if (labels.some(l => l.includes('missing person') || l.includes('lost') || l.includes('child') || l.includes('elderly'))) type = 'missing_person';

  // If unknown, send email with full details + image
  if (type === 'unknown') {
    await sendUnknownIncidentEmail(imagePath, metadata);
  }

  return type;
}

// Email unknown incidents with attachment
async function sendUnknownIncidentEmail(imagePath, metadata) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER, // Your Gmail address
      pass: process.env.GMAIL_PASS, // App password if 2FA enabled
    },
  });

  const { date, time, location, sender, name } = metadata;

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: 'jmanishkumar657@gmail.com', // fixed recipient
    subject: '🚨 Unknown Incident Detected',
    text: `An unknown incident was detected.\n\nDetails:\nName: ${name || 'N/A'}\nDate: ${date || 'N/A'}\nTime: ${time || 'N/A'}\nLocation: ${location || 'N/A'}\nSender: ${sender || 'N/A'}\n\nPlease check the attached image.`,
    attachments: [
      {
        filename: path.basename(imagePath),
        path: imagePath, // attach actual image file
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('✅ Unknown incident email sent successfully with image.');
  } catch (err) {
    console.error('❌ Error sending email:', err);
  }
}

module.exports = {
  classifyIncident,
  classifyIncidentWithGoogle,
};

