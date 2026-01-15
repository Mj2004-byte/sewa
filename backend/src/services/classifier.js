const path = require('path');
const nodemailer = require('nodemailer');

// Simple rule-based classifier stub
async function classifyIncident(mediaPath, metadata = {}) {
  const basename = path.basename(mediaPath).toLowerCase();
  let type = 'unknown';

  if (basename.includes('fire')) type = 'fire';
  else if (basename.includes('dead') || basename.includes('decay') || basename.includes('carcass') || basename.includes('decomposing')) type = 'dead_pet';
  else if (basename.includes('vet') || basename.includes('animal')) type = 'veterinary_accident';
  else if (basename.includes('traffic') || basename.includes('crash') || basename.includes('accident')) type = 'traffic_accident';
  else if (basename.includes('pothole') || basename.includes('road') || basename.includes('damage')) type = 'pothole';
  else if (basename.includes('garbage') || basename.includes('waste') || basename.includes('trash') || basename.includes('litter') || basename.includes('dirty')) type = 'garbage';
  else if (basename.includes('sewage') || basename.includes('water') || basename.includes('flood') || basename.includes('drainage') || basename.includes('overflow')) type = 'sewage';

  // If unknown, send email with full details + media
  if (type === 'unknown') {
    await sendUnknownIncidentEmail(mediaPath, metadata);
  }

  // If pothole, handle pothole-specific logic
  if (type === 'pothole') {
    await handlePotholeReport(mediaPath, metadata);
  }

  // If garbage, handle garbage-specific logic
  if (type === 'garbage') {
    await handleGarbageReport(mediaPath, metadata);
  }

  // If sewage, handle sewage-specific logic
  if (type === 'sewage') {
    await handleSewageReport(mediaPath, metadata);
  }

  // If dead pet, handle dead pet-specific logic
  if (type === 'dead_pet') {
    await handleDeadPetReport(mediaPath, metadata);
  }

  return type;
}

// Google Cloud Vision API support (only for images)
async function classifyIncidentWithGoogle(mediaPath, metadata = {}) {
  // Check if it's a video file - Google Vision API only works with images
  const ext = path.extname(mediaPath).toLowerCase();
  const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'];
  
  if (videoExtensions.includes(ext)) {
    console.log('📹 Video file detected - using rule-based classification only');
    return await classifyIncident(mediaPath, metadata);
  }

  const vision = require('@google-cloud/vision');
  const client = new vision.ImageAnnotatorClient();

  const [result] = await client.labelDetection(mediaPath);
  const labels = result.labelAnnotations.map(label => label.description.toLowerCase());

  let type = 'unknown';
  if (labels.some(l => l.includes('fire') || l.includes('flame') || l.includes('smoke'))) type = 'fire';
  else if (labels.some(l => l.includes('dead') || l.includes('carcass') || l.includes('decomposing') || l.includes('decay') || l.includes('corpse'))) type = 'dead_pet';
  else if (labels.some(l => l.includes('animal') || l.includes('dog') || l.includes('cat') || l.includes('veterinary'))) type = 'veterinary_accident';
  else if (labels.some(l => l.includes('car accident') || l.includes('traffic') || l.includes('crash') || l.includes('vehicle accident'))) type = 'traffic_accident';
  else if (labels.some(l => l.includes('pothole') || l.includes('road damage') || l.includes('asphalt') || l.includes('pavement'))) type = 'pothole';
  else if (labels.some(l => l.includes('garbage') || l.includes('waste') || l.includes('trash') || l.includes('litter') || l.includes('rubbish') || l.includes('pollution'))) type = 'garbage';
  else if (labels.some(l => l.includes('sewage') || l.includes('water') || l.includes('flood') || l.includes('drainage') || l.includes('overflow') || l.includes('waterlogging'))) type = 'sewage';

  // If unknown, send email with full details + media
  if (type === 'unknown') {
    await sendUnknownIncidentEmail(mediaPath, metadata);
  }

  // If pothole, handle pothole-specific logic
  if (type === 'pothole') {
    await handlePotholeReport(mediaPath, metadata);
  }

  // If garbage, handle garbage-specific logic
  if (type === 'garbage') {
    await handleGarbageReport(mediaPath, metadata);
  }

  // If sewage, handle sewage-specific logic
  if (type === 'sewage') {
    await handleSewageReport(mediaPath, metadata);
  }

  // If dead pet, handle dead pet-specific logic
  if (type === 'dead_pet') {
    await handleDeadPetReport(mediaPath, metadata);
  }

  return type;
}

// Email unknown incidents with attachment
async function sendUnknownIncidentEmail(mediaPath, metadata) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER, // Your Gmail address
      pass: process.env.GMAIL_PASS, // App password if 2FA enabled
    },
  });

  const { date, time, location, sender, name } = metadata;
  const isVideo = path.extname(mediaPath).toLowerCase().match(/\.(mp4|mov|avi|mkv|webm|m4v)$/);
  const mediaType = isVideo ? 'video' : 'image';

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: 'jmanishkumar657@gmail.com', // fixed recipient
    subject: `🚨 Unknown Incident Detected - ${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)}`,
    text: `An unknown incident was detected.\n\nDetails:\nName: ${name || 'N/A'}\nDate: ${date || 'N/A'}\nTime: ${time || 'N/A'}\nLocation: ${location || 'N/A'}\nSender: ${sender || 'N/A'}\nMedia Type: ${mediaType}\n\nPlease check the attached ${mediaType}.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath, // attach actual media file
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Unknown incident email sent successfully with ${mediaType}.`);
  } catch (err) {
    console.error('❌ Error sending email:', err);
  }
}

// Database setup for pothole tracking
const Database = require('better-sqlite3');
const db = new Database(path.join(__dirname, '../../sewa.db'));

// Create pothole tracking table
db.exec(`CREATE TABLE IF NOT EXISTS pothole_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_name TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  image_path TEXT,
  reporter_phone TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(location_name, latitude, longitude)
)`);

// Create garbage tracking table
db.exec(`CREATE TABLE IF NOT EXISTS garbage_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_name TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  image_path TEXT,
  reporter_phone TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(location_name, latitude, longitude)
)`);

// Create sewage tracking table
db.exec(`CREATE TABLE IF NOT EXISTS sewage_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_name TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  image_path TEXT,
  reporter_phone TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(location_name, latitude, longitude)
)`);

// Create dead pet tracking table
db.exec(`CREATE TABLE IF NOT EXISTS dead_pet_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_name TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  image_path TEXT,
  reporter_phone TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(location_name, latitude, longitude)
)`);

// Handle pothole reports with escalation logic
async function handlePotholeReport(mediaPath, metadata) {
  const { location, sender, name, date, time } = metadata;
  
  try {
    // Check if this location already has pothole reports
    const existingReports = db.prepare(`
      SELECT COUNT(*) as count 
      FROM pothole_reports 
      WHERE location_name = ? OR (latitude = ? AND longitude = ?)
    `).get(location, metadata.latitude, metadata.longitude);
    
    const reportCount = existingReports.count;
    
    // Insert or update pothole report
    const insertStmt = db.prepare(`
      INSERT OR REPLACE INTO pothole_reports 
      (location_name, latitude, longitude, image_path, reporter_phone, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
    
    insertStmt.run(
      location,
      metadata.latitude || null,
      metadata.longitude || null,
      mediaPath,
      sender
    );
    
    console.log(`🕳️ Pothole report #${reportCount + 1} for location: ${location}`);
    
    // Send email to municipality
    await sendPotholeEmailToMunicipality(mediaPath, metadata, reportCount + 1);
    
    // If 10 or more reports, escalate to Ministry
    if (reportCount + 1 >= 10) {
      console.log(`🚨 ESCALATION: 10+ pothole reports for ${location} - notifying Ministry of Road Transport`);
      await sendPotholeEscalationEmail(mediaPath, metadata, reportCount + 1);
    }
    
  } catch (err) {
    console.error('❌ Error handling pothole report:', err);
  }
}

// Send pothole email to municipality
async function sendPotholeEmailToMunicipality(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const municipalityEmail = getMunicipalityEmail(location);
  const isVideo = path.extname(mediaPath).toLowerCase().match(/\.(mp4|mov|avi|mkv|webm|m4v)$/);
  const mediaType = isVideo ? 'video' : 'image';

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: municipalityEmail,
    subject: `🕳️ Pothole Report #${reportCount} - ${location}`,
    text: `Pothole Report Details:
    
Location: ${location}
Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Report Count for this location: ${reportCount}
Media Type: ${mediaType}

This is report #${reportCount} for this specific location. Please prioritize road maintenance.

${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} attached showing the pothole condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Pothole email sent to municipality: ${municipalityEmail}`);
  } catch (err) {
    console.error('❌ Error sending pothole email to municipality:', err);
  }
}

// Send escalation email to Ministry of Road Transport
async function sendPotholeEscalationEmail(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const ministryEmail = 'ministry@morth.gov.in'; // Ministry of Road Transport email
  const isVideo = path.extname(mediaPath).toLowerCase().match(/\.(mp4|mov|avi|mkv|webm|m4v)$/);
  const mediaType = isVideo ? 'video' : 'image';

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: ministryEmail,
    subject: `🚨 URGENT: Pothole Escalation - ${reportCount} Reports for ${location}`,
    text: `URGENT ESCALATION - Pothole Reports

This location has received ${reportCount} pothole reports, triggering escalation to the Ministry of Road Transport and Highways.

Location: ${location}
Latest Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Total Reports: ${reportCount}
Media Type: ${mediaType}

The local municipality has been notified but the issue persists. Immediate intervention required.

Latest ${mediaType} attached showing current road condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Pothole escalation email sent to Ministry: ${ministryEmail}`);
  } catch (err) {
    console.error('❌ Error sending escalation email to Ministry:', err);
  }
}

// Get municipality email based on location (simplified mapping)
function getMunicipalityEmail(location) {
  // This is a simplified mapping - in production, you'd have a proper database
  const locationLower = location.toLowerCase();
  
  if (locationLower.includes('delhi') || locationLower.includes('new delhi')) {
    return 'municipality@delhi.gov.in';
  } else if (locationLower.includes('mumbai') || locationLower.includes('maharashtra')) {
    return 'municipality@mumbai.gov.in';
  } else if (locationLower.includes('bangalore') || locationLower.includes('karnataka')) {
    return 'municipality@bangalore.gov.in';
  } else if (locationLower.includes('chennai') || locationLower.includes('tamil nadu')) {
    return 'municipality@chennai.gov.in';
  } else if (locationLower.includes('kolkata') || locationLower.includes('west bengal')) {
    return 'municipality@kolkata.gov.in';
  } else {
    // Default fallback
    return 'jmanishkumar657@gmail.com';
  }
}

// Handle garbage reports with escalation logic
async function handleGarbageReport(mediaPath, metadata) {
  const { location, sender, name, date, time } = metadata;
  
  try {
    // Check if this location already has garbage reports
    const existingReports = db.prepare(`
      SELECT COUNT(*) as count 
      FROM garbage_reports 
      WHERE location_name = ? OR (latitude = ? AND longitude = ?)
    `).get(location, metadata.latitude, metadata.longitude);
    
    const reportCount = existingReports.count;
    
    // Insert or update garbage report
    const insertStmt = db.prepare(`
      INSERT OR REPLACE INTO garbage_reports 
      (location_name, latitude, longitude, image_path, reporter_phone, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
    
    insertStmt.run(
      location,
      metadata.latitude || null,
      metadata.longitude || null,
      mediaPath,
      sender
    );
    
    console.log(`🗑️ Garbage report #${reportCount + 1} for location: ${location}`);
    
    // Send email to municipality
    await sendGarbageEmailToMunicipality(mediaPath, metadata, reportCount + 1);
    
    // If 10 or more reports, escalate to Ministry of Environment
    if (reportCount + 1 >= 10) {
      console.log(`🚨 ESCALATION: 10+ garbage reports for ${location} - notifying Ministry of Environment, Forest and Climate Change`);
      await sendGarbageEscalationEmail(mediaPath, metadata, reportCount + 1);
    }
    
  } catch (err) {
    console.error('❌ Error handling garbage report:', err);
  }
}

// Send garbage email to municipality
async function sendGarbageEmailToMunicipality(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const municipalityEmail = getMunicipalityEmail(location);
  const isVideo = path.extname(mediaPath).toLowerCase().match(/\.(mp4|mov|avi|mkv|webm|m4v)$/);
  const mediaType = isVideo ? 'video' : 'image';

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: municipalityEmail,
    subject: `🗑️ Garbage/Waste Report #${reportCount} - ${location}`,
    text: `Garbage/Waste Report Details:
    
Location: ${location}
Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Report Count for this location: ${reportCount}
Media Type: ${mediaType}

This is report #${reportCount} for this specific location. Please prioritize waste management and street cleaning.

${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} attached showing the garbage/waste condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Garbage email sent to municipality: ${municipalityEmail}`);
  } catch (err) {
    console.error('❌ Error sending garbage email to municipality:', err);
  }
}

// Send escalation email to Ministry of Environment, Forest and Climate Change
async function sendGarbageEscalationEmail(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const ministryEmail = 'ministry@moefcc.gov.in'; // Ministry of Environment, Forest and Climate Change email

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: ministryEmail,
    subject: `🚨 URGENT: Garbage/Waste Escalation - ${reportCount} Reports for ${location}`,
    text: `URGENT ESCALATION - Garbage/Waste Reports

This location has received ${reportCount} garbage/waste reports, triggering escalation to the Ministry of Environment, Forest and Climate Change.

Location: ${location}
Latest Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Total Reports: ${reportCount}

The local municipality has been notified but the issue persists. Immediate intervention required for environmental health and public sanitation.

Latest image attached showing current waste condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Garbage escalation email sent to Ministry of Environment: ${ministryEmail}`);
  } catch (err) {
    console.error('❌ Error sending escalation email to Ministry of Environment:', err);
  }
}

// Handle sewage reports with escalation logic
async function handleSewageReport(mediaPath, metadata) {
  const { location, sender, name, date, time } = metadata;
  
  try {
    // Check if this location already has sewage reports
    const existingReports = db.prepare(`
      SELECT COUNT(*) as count 
      FROM sewage_reports 
      WHERE location_name = ? OR (latitude = ? AND longitude = ?)
    `).get(location, metadata.latitude, metadata.longitude);
    
    const reportCount = existingReports.count;
    
    // Insert or update sewage report
    const insertStmt = db.prepare(`
      INSERT OR REPLACE INTO sewage_reports 
      (location_name, latitude, longitude, image_path, reporter_phone, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
    
    insertStmt.run(
      location,
      metadata.latitude || null,
      metadata.longitude || null,
      mediaPath,
      sender
    );
    
    console.log(`💧 Sewage report #${reportCount + 1} for location: ${location}`);
    
    // Send email to municipality
    await sendSewageEmailToMunicipality(mediaPath, metadata, reportCount + 1);
    
    // If 10 or more reports, escalate to Ministry of Housing and Urban Affairs
    if (reportCount + 1 >= 10) {
      console.log(`🚨 ESCALATION: 10+ sewage reports for ${location} - notifying Ministry of Housing and Urban Affairs`);
      await sendSewageEscalationEmail(mediaPath, metadata, reportCount + 1);
    }
    
  } catch (err) {
    console.error('❌ Error handling sewage report:', err);
  }
}

// Send sewage email to municipality
async function sendSewageEmailToMunicipality(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const municipalityEmail = getMunicipalityEmail(location);

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: municipalityEmail,
    subject: `💧 Sewage/Water Issue Report #${reportCount} - ${location}`,
    text: `Sewage/Water Issue Report Details:
    
Location: ${location}
Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Report Count for this location: ${reportCount}

This is report #${reportCount} for this specific location. Please prioritize sewage and drainage maintenance.

Image attached showing the sewage/water issue condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Sewage email sent to municipality: ${municipalityEmail}`);
  } catch (err) {
    console.error('❌ Error sending sewage email to municipality:', err);
  }
}

// Send escalation email to Ministry of Housing and Urban Affairs
async function sendSewageEscalationEmail(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const ministryEmail = 'ministry@mohua.gov.in'; // Ministry of Housing and Urban Affairs email

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: ministryEmail,
    subject: `🚨 URGENT: Sewage/Water Issue Escalation - ${reportCount} Reports for ${location}`,
    text: `URGENT ESCALATION - Sewage/Water Issue Reports

This location has received ${reportCount} sewage/water issue reports, triggering escalation to the Ministry of Housing and Urban Affairs.

Location: ${location}
Latest Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Total Reports: ${reportCount}

The local municipality has been notified but the issue persists. Immediate intervention required for urban infrastructure and public health.

Latest image attached showing current sewage/water condition.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Sewage escalation email sent to Ministry of Housing and Urban Affairs: ${ministryEmail}`);
  } catch (err) {
    console.error('❌ Error sending escalation email to Ministry of Housing and Urban Affairs:', err);
  }
}

// Handle dead pet reports with immediate municipality notification
async function handleDeadPetReport(mediaPath, metadata) {
  const { location, sender, name, date, time } = metadata;
  
  try {
    // Check if this location already has dead pet reports
    const existingReports = db.prepare(`
      SELECT COUNT(*) as count 
      FROM dead_pet_reports 
      WHERE location_name = ? OR (latitude = ? AND longitude = ?)
    `).get(location, metadata.latitude, metadata.longitude);
    
    const reportCount = existingReports.count;
    
    // Insert or update dead pet report
    const insertStmt = db.prepare(`
      INSERT OR REPLACE INTO dead_pet_reports 
      (location_name, latitude, longitude, image_path, reporter_phone, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
    
    insertStmt.run(
      location,
      metadata.latitude || null,
      metadata.longitude || null,
      mediaPath,
      sender
    );
    
    console.log(`💀 Dead pet report #${reportCount + 1} for location: ${location}`);
    
    // Immediately send email to municipality
    await sendDeadPetEmailToMunicipality(mediaPath, metadata, reportCount + 1);
    
    // Also make a call to municipality
    await makeDeadPetCallToMunicipality(metadata, reportCount + 1);
    
  } catch (err) {
    console.error('❌ Error handling dead pet report:', err);
  }
}

// Send dead pet email to municipality
async function sendDeadPetEmailToMunicipality(mediaPath, metadata, reportCount) {
  const transporter = nodemailer.createTransporter({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });

  const { location, sender, name, date, time } = metadata;
  const municipalityEmail = getMunicipalityEmail(location);
  const isVideo = path.extname(mediaPath).toLowerCase().match(/\.(mp4|mov|avi|mkv|webm|m4v)$/);
  const mediaType = isVideo ? 'video' : 'image';

  const mailOptions = {
    from: process.env.GMAIL_USER,
    to: municipalityEmail,
    subject: `💀 URGENT: Dead Pet/Animal Report #${reportCount} - ${location}`,
    text: `URGENT: Dead Pet/Animal Report Details:
    
Location: ${location}
Reporter: ${name || 'Anonymous'} (${sender})
Date: ${date || 'N/A'}
Time: ${time || 'N/A'}
Report Count for this location: ${reportCount}
Media Type: ${mediaType}

This is a URGENT report of a dead pet/animal that requires immediate attention for public health and sanitation.

The animal carcass needs to be removed immediately to prevent:
- Health hazards
- Disease spread
- Public nuisance
- Environmental contamination

${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} attached showing the dead animal condition.

Please dispatch a team immediately for removal and proper disposal.`,
    attachments: [
      {
        filename: path.basename(mediaPath),
        path: mediaPath,
      },
    ],
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Dead pet email sent to municipality: ${municipalityEmail}`);
  } catch (err) {
    console.error('❌ Error sending dead pet email to municipality:', err);
  }
}

// Make call to municipality for dead pet report
async function makeDeadPetCallToMunicipality(metadata, reportCount) {
  const { location, sender, name } = metadata;
  
  // Get municipality phone number based on location
  const municipalityPhone = getMunicipalityPhone(location);
  
  if (!municipalityPhone) {
    console.log('No municipality phone number found for location:', location);
    return;
  }

  try {
    // Use Twilio to make the call
    const twilio = require('twilio');
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioNumber = process.env.TWILIO_PHONE_NUMBER;
    
    const client = twilio(accountSid, authToken);
    
    // Create TwiML for the call
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    URGENT: Dead Pet Report from SEWA Emergency System.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    A dead pet or animal has been reported at ${location}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Reporter: ${name || 'Anonymous'}, Phone: ${sender}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    This is report number ${reportCount} for this location.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Immediate removal required for public health and sanitation.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Please dispatch a team immediately. Thank you.
  </Say>
</Response>`;

    const call = await client.calls.create({
      twiml: twiml,
      to: municipalityPhone,
      from: twilioNumber
    });

    console.log(`📞 Dead pet call made to municipality: ${municipalityPhone}, SID: ${call.sid}`);
  } catch (err) {
    console.error('❌ Error making dead pet call to municipality:', err);
  }
}

// Get municipality phone number based on location
function getMunicipalityPhone(location) {
  const locationLower = location.toLowerCase();
  
  if (locationLower.includes('delhi') || locationLower.includes('new delhi')) {
    return '+9111234567890'; // Delhi municipality phone
  } else if (locationLower.includes('mumbai') || locationLower.includes('maharashtra')) {
    return '+9122234567890'; // Mumbai municipality phone
  } else if (locationLower.includes('bangalore') || locationLower.includes('karnataka')) {
    return '+9180234567890'; // Bangalore municipality phone
  } else if (locationLower.includes('chennai') || locationLower.includes('tamil nadu')) {
    return '+9144234567890'; // Chennai municipality phone
  } else if (locationLower.includes('kolkata') || locationLower.includes('west bengal')) {
    return '+9133234567890'; // Kolkata municipality phone
  } else {
    // Default fallback - use a general emergency number
    return '+911234567890';
  }
}

module.exports = {
  classifyIncident,
  classifyIncidentWithGoogle,
};

