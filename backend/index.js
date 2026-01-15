require("dotenv").config();
const twilio = require("twilio");
const { sendWhatsApp } = require('./src/services/dispatcher');

const client = new twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const twilioNumber = process.env.TWILIO_NUMBER; // MUST match .env

async function callAlert(message, imageDetails = {}) {
  console.log("Debug: from =", twilioNumber, "to =", process.env.ALERT_PHONE);

  if (!twilioNumber) {
    console.error("❌ Twilio 'from' number is undefined!");
    return;
  }

  if (!process.env.ALERT_PHONE) {
    console.error("❌ Alert phone number is undefined!");
    return;
  }

  try {
    // Create TwiML directly for better voice quality
    const location = imageDetails.location || 'Unknown Location';
    const reporter = imageDetails.reporter || 'Unknown Reporter';
    const timestamp = imageDetails.timestamp || 'Unknown Time';
    const imageFile = imageDetails.imagePath ? path.basename(imageDetails.imagePath) : 'Image Attached';
    
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    SEWA Emergency Alert. This is an automated call from the SEWA emergency response system.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    An unspecified incident has been reported at ${location}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Reporter phone number: ${reporter}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Time of incident: ${timestamp}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Image file: ${imageFile}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Please check your email immediately for the complete image and detailed information.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    This is an automated alert. Goodbye.
  </Say>
</Response>`;
    
    const call = await client.calls.create({
      twiml: twiml,
      to: process.env.ALERT_PHONE,
      from: twilioNumber,
      statusCallback: `${process.env.BASE_URL || 'http://localhost:3001'}/call-status`,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });
    console.log("📞 Call started, SID:", call.sid);
    console.log("📞 Using TwiML for professional voice quality");
    console.log("📞 TwiML Content:", twiml);
  } catch (err) {
    console.error("❌ Call failed:", err.message);
  }
}

// Voice call for classified incidents to emergency services
async function callEmergencyService(phoneNumber, incidentType, imageDetails = {}) {
  console.log("📞 Calling emergency service:", phoneNumber, "for incident:", incidentType);

  if (!twilioNumber) {
    console.error("❌ Twilio 'from' number is undefined!");
    return;
  }

  if (!phoneNumber) {
    console.error("❌ Emergency service phone number is undefined!");
    return;
  }

  try {
    const location = imageDetails.location || 'Unknown Location';
    const reporter = imageDetails.reporter || 'Unknown Reporter';
    const timestamp = imageDetails.timestamp || 'Unknown Time';
    const imageFile = imageDetails.imagePath ? path.basename(imageDetails.imagePath) : 'Image Attached';
    
    // Create incident-specific message
    let incidentDescription = '';
    switch (incidentType) {
      case 'fire':
        incidentDescription = 'Fire emergency';
        break;
      case 'veterinary_accident':
        incidentDescription = 'Animal emergency';
        break;
      case 'traffic_accident':
        incidentDescription = 'Traffic accident';
        break;
      case 'missing_person':
        incidentDescription = 'Missing person report';
        break;
      default:
        incidentDescription = 'Emergency incident';
    }
    
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    SEWA Emergency Alert. This is an automated call from the SEWA emergency response system.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    ${incidentDescription} has been reported at ${location}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Reporter phone number: ${reporter}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Time of incident: ${timestamp}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Image file: ${imageFile}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Please check your email immediately for the complete image and detailed information.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    This is an automated alert. Goodbye.
  </Say>
</Response>`;
    
    const call = await client.calls.create({
      twiml: twiml,
      to: phoneNumber,
      from: twilioNumber,
      statusCallback: `${process.env.BASE_URL || 'http://localhost:3001'}/call-status`,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });
    console.log("📞 Emergency call started, SID:", call.sid);
    console.log("📞 Calling:", phoneNumber, "for", incidentType);
    return { success: true, callSid: call.sid };
  } catch (err) {
    console.error("❌ Emergency call failed:", err.message);
    return { success: false, error: err.message };
  }
}






// backend/index.js
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const Database = require('better-sqlite3');
const sendMail = require('./mailer'); // ✅ Import mailer module
const { classifyIncident } = require('./src/services/classifier'); // Import actual classifier
const { dispatchAlerts } = require('./src/services/dispatcher'); // Import real dispatcher

// Load env
dotenv.config({ path: path.join(__dirname, '.env') });

// Express setup
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve splash.html as the default page (before static middleware)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'splash.html'));
});

// Serve static files from parent directory
app.use(express.static(path.join(__dirname, '..')));

// JWT secret
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

// Google OAuth client
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Upload folder
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    let ext = path.extname(file.originalname || '.jpg');
    
    // Handle video files
    if (file.mimetype.startsWith('video/')) {
      ext = path.extname(file.originalname || '.mp4');
    }
    
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({ 
  storage,
  fileFilter: (req, file, cb) => {
    // Accept both images and videos
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image and video files are allowed!'), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit for videos
  }
});

// SQLite setup
const db = new Database(path.join(__dirname, 'sewa.db'));
db.exec(`CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  incident TEXT NOT NULL,
  location_name TEXT,
  latitude REAL,
  longitude REAL,
  image_path TEXT,
  created_at TEXT DEFAULT (datetime(\'now\'))
)`);

// Create users table for authentication
db.exec(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE NOT NULL,
  name TEXT,
  email TEXT,
  created_at TEXT DEFAULT (datetime(\'now\')),
  last_login TEXT,
  is_active INTEGER DEFAULT 1
)`);

// Middleware: JWT auth
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}

// Classifier is now imported from services/classifier.js

// Dispatcher is now imported from services/dispatcher.js

// Find nearby services based on location
async function findNearbyServices(locationName, coords) {
  // This is a simplified implementation - in production, you'd use a proper geocoding service
  const services = {
    police: [],
    hospitals: [],
    fireStations: [],
    electricity: [],
    veterinary: [],
    municipality: []
  };

  // Add municipality services for pothole reports
  const locationLower = locationName.toLowerCase();
  if (locationLower.includes('delhi') || locationLower.includes('new delhi')) {
    services.municipality.push({
      name: 'Delhi Municipal Corporation',
      phone: '+91-11-23456789',
      email: 'municipality@delhi.gov.in'
    });
  } else if (locationLower.includes('mumbai') || locationLower.includes('maharashtra')) {
    services.municipality.push({
      name: 'Mumbai Municipal Corporation',
      phone: '+91-22-23456789',
      email: 'municipality@mumbai.gov.in'
    });
  } else if (locationLower.includes('bangalore') || locationLower.includes('karnataka')) {
    services.municipality.push({
      name: 'Bangalore Municipal Corporation',
      phone: '+91-80-23456789',
      email: 'municipality@bangalore.gov.in'
    });
  } else if (locationLower.includes('chennai') || locationLower.includes('tamil nadu')) {
    services.municipality.push({
      name: 'Chennai Municipal Corporation',
      phone: '+91-44-23456789',
      email: 'municipality@chennai.gov.in'
    });
  } else if (locationLower.includes('kolkata') || locationLower.includes('west bengal')) {
    services.municipality.push({
      name: 'Kolkata Municipal Corporation',
      phone: '+91-33-23456789',
      email: 'municipality@kolkata.gov.in'
    });
  } else {
    // Default municipality
    services.municipality.push({
      name: 'Local Municipality',
      phone: '+91-9999999999',
      email: 'jmanishkumar657@gmail.com'
    });
  }

  return services;
}

// Google Client ID endpoint
app.get('/api/auth/google/client-id', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(500).json({ error: 'google_client_id_not_set' });
  res.json({ clientId });
});

// Google login endpoint
app.post('/api/auth/google', async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) return res.status(400).json({ error: 'idToken_missing' });
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const token = jwt.sign({ email: payload.email, name: payload.name }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(401).json({ error: 'invalid_id_token' });
  }
});

// OTP storage (in production, use Redis or database)
const otpStorage = new Map();

// Generate random 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send OTP endpoint
app.post('/api/auth/send-otp', async (req, res) => {
  const { phone, isLogin, name, email } = req.body;
  
  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }
  
  // Validate phone number format
  const phoneRegex = /^\+91[6-9]\d{9}$/;
  if (!phoneRegex.test(phone)) {
    return res.status(400).json({ error: 'Invalid phone number format' });
  }
  
  // Validate registration fields if registering
  if (!isLogin) {
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name is required and must be at least 2 characters' });
    }
    
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
  }
  
  try {
    // Generate OTP
    const otp = generateOTP();
    const expiresAt = Date.now() + (5 * 60 * 1000); // 5 minutes
    
    // Store OTP
    const otpData = {
      otp,
      expiresAt,
      attempts: 0,
      isLogin
    };
    
    // Include name and email for registration
    if (!isLogin) {
      otpData.name = name.trim();
      otpData.email = email.trim();
    }
    
    otpStorage.set(phone, otpData);
    
    // Send OTP via WhatsApp
    try {
      // Check if Twilio credentials are available
      if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_NUMBER) {
        throw new Error('Twilio credentials not configured');
      }
      
      console.log(`📱 Attempting to send SMS to ${phone} from ${process.env.TWILIO_NUMBER}`);
      
      const message = await client.messages.create({
        body: `Your SEWA verification code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`,
        from: process.env.TWILIO_NUMBER,
        to: phone
      });
      
      console.log(`✅ OTP sent via SMS to ${phone}: ${otp} (Message SID: ${message.sid})`);
      
      res.json({ 
        success: true, 
        message: 'OTP sent successfully via SMS',
        otp: otp // Include OTP in response for development
      });
      
    } catch (smsError) {
      console.error('❌ SMS sending failed:', smsError.message);
      console.error('❌ Full error:', smsError);
      
      // Fallback: Log OTP for development
      console.log(`📱 OTP for ${phone}: ${otp} (Expires in 5 minutes) - SMS failed, using fallback`);
      
      res.json({ 
        success: true, 
        message: 'OTP generated (SMS failed, check console for OTP)',
        // For development fallback
        otp: otp,
        error: smsError.message
      });
    }
    
  } catch (error) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Direct login endpoint (bypass OTP for testing)
app.post('/api/auth/direct-login', async (req, res) => {
  const { phone } = req.body;
  
  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }
  
  try {
    // Generate JWT token directly
    const token = jwt.sign(
      { 
        phone: phone,
        isLogin: true,
        verified: true 
      }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    );
    
    // Store/update user in database
    try {
      // Check if user already exists
      const existingUser = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
      
      if (!existingUser) {
        // Create new user
        db.prepare('INSERT INTO users (phone, created_at, last_login) VALUES (?, datetime(\'now\'), datetime(\'now\'))')
          .run(phone);
        console.log(`✅ New user created via direct login: ${phone}`);
      } else {
        // Update last login
        db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE phone = ?').run(phone);
        console.log(`✅ User logged in via direct login: ${phone}`);
      }
    } catch (dbError) {
      console.error('Database error:', dbError);
      // Continue with token generation even if DB fails
    }
    
    res.json({ 
      success: true, 
      message: 'Direct login successful',
      token: token,
      phone: phone
    });
    
  } catch (error) {
    console.error('Error in direct login:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Verify OTP endpoint
app.post('/api/auth/verify-otp', async (req, res) => {
  const { phone, otp, isLogin } = req.body;
  
  if (!phone || !otp) {
    return res.status(400).json({ error: 'Phone number and OTP are required' });
  }
  
  try {
    const storedData = otpStorage.get(phone);
    
    if (!storedData) {
      return res.status(400).json({ error: 'OTP not found or expired' });
    }
    
    // Check if OTP is expired
    if (Date.now() > storedData.expiresAt) {
      otpStorage.delete(phone);
      return res.status(400).json({ error: 'OTP has expired' });
    }
    
    // Check attempt limit
    if (storedData.attempts >= 3) {
      otpStorage.delete(phone);
      return res.status(400).json({ error: 'Too many failed attempts. Please request a new OTP.' });
    }
    
    // Verify OTP
    if (storedData.otp !== otp) {
      storedData.attempts++;
      otpStorage.set(phone, storedData);
      return res.status(400).json({ error: 'Invalid OTP' });
    }
    
    // OTP is correct
    otpStorage.delete(phone);
    
    // Generate JWT token
    const token = jwt.sign(
      { 
        phone: phone,
        isLogin: isLogin,
        verified: true 
      }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    );
    
    // Store user in database (if registering)
    if (!isLogin) {
      try {
        // Check if user already exists
        const existingUser = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
        
        if (!existingUser) {
          // Create new user with name and email
          const name = storedData.name || '';
          const email = storedData.email || '';
          db.prepare('INSERT INTO users (phone, name, email, created_at, last_login) VALUES (?, ?, ?, datetime(\'now\'), datetime(\'now\'))')
            .run(phone, name, email);
          console.log(`✅ New user registered: ${phone} (${name}, ${email})`);
          
          // Verify the user was created correctly
          const verifyUser = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
          console.log(`📊 User verification:`, verifyUser);
        } else {
          // Update user info and last login
          const name = storedData.name || existingUser.name || '';
          const email = storedData.email || existingUser.email || '';
          db.prepare('UPDATE users SET name = ?, email = ?, last_login = datetime(\'now\') WHERE phone = ?')
            .run(name, email, phone);
          console.log(`✅ User info updated: ${phone} (${name}, ${email})`);
          
          // Verify the user was updated correctly
          const verifyUser = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
          console.log(`📊 User verification after update:`, verifyUser);
        }
      } catch (dbError) {
        console.error('Database error:', dbError);
        // Continue with token generation even if DB fails
      }
    } else {
      // Update last login for existing user
      try {
        db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE phone = ?').run(phone);
        console.log(`✅ User logged in: ${phone}`);
      } catch (dbError) {
        console.error('Database error:', dbError);
      }
    }
    
    res.json({ 
      success: true, 
      message: 'OTP verified successfully',
      token: token,
      phone: phone
    });
    
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

// Verify token endpoint
app.get('/api/auth/verify-token', authMiddleware, (req, res) => {
  res.json({ 
    success: true, 
    user: req.user 
  });
});

// Get user profile endpoint
app.get('/api/auth/me', authMiddleware, (req, res) => {
  try {
    const phone = req.user.phone;
    const user = db.prepare('SELECT id, phone, name, email, created_at, last_login FROM users WHERE phone = ?').get(phone);
    
    console.log(`📊 Fetching user data for phone: ${phone}`);
    console.log(`📊 User data from database:`, user);
    
    if (!user) {
      console.log(`❌ User not found in database for phone: ${phone}`);
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({ 
      success: true, 
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name || '',
        email: user.email || '',
        created_at: user.created_at,
        last_login: user.last_login
      }
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
});

// Call status webhook
app.post('/call-status', (req, res) => {
  const { CallSid, CallStatus, CallDuration, To, From } = req.body;
  console.log('📞 Call Status Update:');
  console.log('  SID:', CallSid);
  console.log('  Status:', CallStatus);
  console.log('  Duration:', CallDuration);
  console.log('  To:', To);
  console.log('  From:', From);
  
  if (CallStatus === 'completed') {
    console.log('✅ Call completed successfully');
  } else if (CallStatus === 'failed') {
    console.log('❌ Call failed');
  } else if (CallStatus === 'answered') {
    console.log('📞 Call was answered - voice should be playing');
  }
  
  res.status(200).send('OK');
});

// TwiML endpoint for voice calls
app.post('/voice', (req, res) => {
  const { location, reporter, timestamp, imageFile } = req.body;
  
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    SEWA Emergency Alert. This is an automated call from the SEWA emergency response system.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    An unspecified incident has been reported at ${location || 'unknown location'}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Reporter phone number: ${reporter || 'unknown'}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Time of incident: ${timestamp || 'unknown time'}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Image file: ${imageFile || 'image attached'}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Please check your email immediately for the complete image and detailed information.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    This is an automated alert. Goodbye.
  </Say>
</Response>`;

  res.type('text/xml');
  res.send(twiml);
});

// Report endpoint
app.post('/api/report', upload.single('image'), async (req, res) => {
  try {
    const { locationName, phone, timestamp, latitude, longitude } = req.body;
    const imagePath = req.file ? req.file.path : null;

    if (!imagePath || !locationName || !phone || !timestamp) {
      return res.status(400).json({ error: 'image, locationName, phone, timestamp are required' });
    }

    const metadata = {
      name: req.body.name || 'Unknown',
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString(),
      location: locationName,
      sender: phone
    };
    const incident = await classifyIncident(imagePath, metadata);

    // Send email via mailer.js
    if (incident === 'unknown') {
      const subject = 'SEWA ALERT: Unclassified Incident';
      const text = `SEWA ALERT: Unclassified incident reported.
Location: ${locationName}
Reporter: ${phone}
Time: ${timestamp}`;

      await sendMail(subject, text, [
        { filename: path.basename(imagePath), path: imagePath }
      ]);
      const imageDetails = {
        location: locationName,
        reporter: phone,
        timestamp: timestamp,
        imagePath: imagePath
      };
      
      await callAlert(
        `Unclassified incident reported at ${locationName}, by ${phone}, on ${timestamp}. Image file: ${path.basename(imagePath)}. Please check your email immediately for the image.`,
        imageDetails
      );

    }

    

    const coords = latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : null;
    const nearby = await findNearbyServices(locationName, coords);
    const dispatchResult = await dispatchAlerts({ incident, locationName, phone, timestamp, imagePath, nearby });

    const lastInsert = db.prepare(`INSERT INTO reports (phone, incident, location_name, latitude, longitude, image_path)
      VALUES (?, ?, ?, ?, ?, ?)`).run(phone, incident, locationName, coords?.latitude || null, coords?.longitude || null, imagePath);

    res.json({ success: true, reportId: lastInsert.lastInsertRowid, incident, dispatched: dispatchResult });
  } catch (err) {
  console.error("❌ Report API failed:", err);
  res.status(500).json({ error: 'internal_error', details: err.message });
}

});

// ---------- Safety Tracking API Endpoints ---------- //

// Create safety tracking table
db.prepare(`
  CREATE TABLE IF NOT EXISTS safety_tracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_phone TEXT NOT NULL,
    destination TEXT NOT NULL,
    alt_phone TEXT NOT NULL,
    account_type TEXT NOT NULL,
    account_id TEXT NOT NULL,
    estimated_time INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    current_lat REAL,
    current_lng REAL,
    last_lat REAL,
    last_lng REAL,
    destination_lat REAL,
    destination_lng REAL,
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`).run();

// Add missing columns to existing table
try {
  db.prepare(`ALTER TABLE safety_tracking ADD COLUMN account_id TEXT`).run();
} catch (e) {
  // Column already exists, ignore error
}

try {
  db.prepare(`ALTER TABLE safety_tracking ADD COLUMN destination_lat REAL`).run();
} catch (e) {
  // Column already exists, ignore error
}

try {
  db.prepare(`ALTER TABLE safety_tracking ADD COLUMN destination_lng REAL`).run();
} catch (e) {
  // Column already exists, ignore error
}

// Start safety tracking
app.post('/api/safety/start', (req, res) => {
  try {
    const { destination, altPhone, accountType, accountId, estimatedTime, currentLocation, destinationCoords } = req.body;
    const userPhone = req.user?.phone || 'unknown';
    
    if (!destination || !altPhone || !accountType || !accountId || !estimatedTime) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const startTime = new Date().toISOString();
    const currentLat = currentLocation?.lat || null;
    const currentLng = currentLocation?.lng || null;
    
    const result = db.prepare(`
      INSERT INTO safety_tracking 
      (user_phone, destination, alt_phone, account_type, account_id, estimated_time, start_time, current_lat, current_lng, last_lat, last_lng, destination_lat, destination_lng)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userPhone, destination, altPhone, accountType, accountId, estimatedTime, startTime, currentLat, currentLng, currentLat, currentLng, destinationCoords?.lat || null, destinationCoords?.lng || null);
    
    console.log('Safety tracking started:', result.lastInsertRowid);
    res.json({ success: true, trackingId: result.lastInsertRowid });
  } catch (error) {
    console.error('Safety tracking start error:', error);
    res.status(500).json({ error: 'Failed to start safety tracking' });
  }
});

// Update safety tracking location
app.post('/api/safety/update-location', (req, res) => {
  try {
    const { trackingId, currentLocation } = req.body;
    
    if (!trackingId || !currentLocation) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const result = db.prepare(`
      UPDATE safety_tracking 
      SET current_lat = ?, current_lng = ?, last_lat = ?, last_lng = ?, updated_at = datetime('now')
      WHERE id = ? AND status = 'active'
    `).run(currentLocation.lat, currentLocation.lng, currentLocation.lat, currentLocation.lng, trackingId);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Tracking not found or inactive' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Safety tracking update error:', error);
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// Stop safety tracking
app.post('/api/safety/stop', (req, res) => {
  try {
    const { trackingId } = req.body;
    
    if (!trackingId) {
      return res.status(400).json({ error: 'Tracking ID required' });
    }
    
    const result = db.prepare(`
      UPDATE safety_tracking 
      SET status = 'completed', updated_at = datetime('now')
      WHERE id = ? AND status = 'active'
    `).run(trackingId);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Tracking not found or already stopped' });
    }
    
    console.log('Safety tracking stopped:', trackingId);
    res.json({ success: true });
  } catch (error) {
    console.error('Safety tracking stop error:', error);
    res.status(500).json({ error: 'Failed to stop tracking' });
  }
});

// Make safety confirmation call
app.post('/api/safety/call', async (req, res) => {
  try {
    const { phone, callType, destination, currentLocation, trackingData } = req.body;
    
    if (!phone) {
      return res.status(400).json({ error: 'Phone number required' });
    }
    
    console.log(`Making ${callType} call to ${phone}`);
    
    // Get account type and ID from tracking data
    const accountType = trackingData?.accountType || 'Unknown';
    const accountId = trackingData?.accountId || 'Not provided';
    const latitude = currentLocation?.lat || 'Not available';
    const longitude = currentLocation?.lng || 'Not available';
    
    // Create TwiML for safety confirmation call
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    SEWA Safety Confirmation Call. This is an automated call from the SEWA safety tracking system.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    ${callType === 'safety_confirmation' ? 
      'You were expected to reach your destination by now. Please confirm if you have arrived safely.' :
      'This is an emergency call. The person you are tracking was expected to reach their destination but has not confirmed arrival.'}
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Destination: ${destination || 'Unknown destination'}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Account Type: ${accountType}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Account ID: ${accountId}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Current Latitude: ${latitude}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Current Longitude: ${longitude}.
  </Say>
  <Pause length="2"/>
  <Say voice="alice" language="en-US" rate="0.8">
    ${callType === 'safety_confirmation' ? 
      'Please press 1 to confirm you have arrived safely, or press 2 if you need help.' :
      'Please press 1 if you have heard from the person, or press 2 if you need to report this as an emergency.'}
  </Say>
  <Gather numDigits="1" timeout="10" action="/api/safety/call-response">
    <Say voice="alice" language="en-US" rate="0.8">
      Please make your selection now.
    </Say>
  </Gather>
  <Say voice="alice" language="en-US" rate="0.8">
    No response received. This call will be logged for follow-up.
  </Say>
</Response>`;

    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('Safety call error:', error);
    res.status(500).json({ error: 'Failed to make call' });
  }
});

// Handle safety call response
app.post('/api/safety/call-response', (req, res) => {
  try {
    const { Digits } = req.body;
    
    let response = '';
    if (Digits === '1') {
      response = 'Thank you for confirming. Your safety tracking has been updated.';
    } else if (Digits === '2') {
      response = 'Help has been requested. Emergency services will be contacted.';
    } else {
      response = 'Invalid selection. Please contact emergency services if needed.';
    }
    
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    ${response}
  </Say>
  <Say voice="alice" language="en-US" rate="0.8">
    This call is now ending. Goodbye.
  </Say>
</Response>`;

    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('Safety call response error:', error);
    res.status(500).json({ error: 'Failed to process call response' });
  }
});

// Send last location to alternate number
app.post('/api/safety/last-location', async (req, res) => {
  try {
    const { altPhone, lastLocation, destination, trackingData } = req.body;
    
    if (!altPhone || !lastLocation) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    console.log(`Sending last location to ${altPhone}`);
    
    // Get account type and ID from tracking data
    const accountType = trackingData?.accountType || 'Unknown';
    const accountId = trackingData?.accountId || 'Not provided';
    const latitude = lastLocation.lat;
    const longitude = lastLocation.lng;
    
    // Send SMS with last location, account type, account ID, and coordinates
    const message = `SEWA Safety Alert: The person you are tracking has not confirmed arrival at ${destination}. Account Type: ${accountType}. Account ID: ${accountId}. Last known location - Latitude: ${latitude}, Longitude: ${longitude}. Please check on them immediately.`;
    
    try {
      await client.messages.create({
        body: message,
        from: twilioNumber,
        to: altPhone
      });
      
      console.log('Last location SMS sent to:', altPhone);
      res.json({ success: true, message: 'Last location sent successfully' });
    } catch (smsError) {
      console.error('SMS sending failed:', smsError);
      res.json({ success: false, error: 'SMS sending failed', details: smsError.message });
    }
  } catch (error) {
    console.error('Last location error:', error);
    res.status(500).json({ error: 'Failed to send last location' });
  }
});

// Send safety tracking email notification
app.post('/api/safety/send-email', async (req, res) => {
  try {
    const { trackingId, emailType, trackingData } = req.body;
    
    if (!trackingId || !emailType) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Get tracking data from database
    const tracking = db.prepare(`
      SELECT * FROM safety_tracking WHERE id = ? AND status = 'active'
    `).get(trackingId);
    
    if (!tracking) {
      return res.status(404).json({ error: 'Active tracking not found' });
    }
    
    let subject, text;
    const expectedArrival = new Date(new Date(tracking.start_time).getTime() + tracking.estimated_time * 60000);
    
    if (emailType === 'arrival_time_reached') {
      subject = 'SEWA Safety Alert: Expected Arrival Time Reached';
      text = `Safety Tracking Alert - Arrival Time Reached

The person you are tracking was expected to reach their destination by now.

Tracking Details:
- Destination: ${tracking.destination}
- Expected Arrival: ${expectedArrival.toLocaleString()}
- Account Type: ${tracking.account_type}
- Account ID: ${tracking.account_id}
- Alternative Contact: ${tracking.alt_phone}
- Current Location: ${tracking.current_lat ? `${tracking.current_lat}, ${tracking.current_lng}` : 'Not available'}

Please check on them immediately. If you cannot reach them, contact emergency services.

This is an automated alert from SEWA Safety Tracking System.`;
    } else if (emailType === 'arrival_time_exceeded') {
      subject = 'SEWA Safety Alert: Arrival Time Exceeded - Emergency';
      text = `URGENT Safety Alert - Arrival Time Exceeded

The person you are tracking has not confirmed arrival and the expected time has been exceeded by 30 minutes.

Tracking Details:
- Destination: ${tracking.destination}
- Expected Arrival: ${expectedArrival.toLocaleString()}
- Current Time: ${new Date().toLocaleString()}
- Account Type: ${tracking.account_type}
- Account ID: ${tracking.account_id}
- Alternative Contact: ${tracking.alt_phone}
- Last Known Location: ${tracking.last_lat ? `${tracking.last_lat}, ${tracking.last_lng}` : 'Not available'}

This is an URGENT alert. Please:
1. Try to contact them immediately
2. Check their last known location
3. Contact emergency services if needed

This is an automated alert from SEWA Safety Tracking System.`;
    }
    
    // Send email
    await sendMail(subject, text, []);
    console.log(`Safety email sent: ${emailType} for tracking ID: ${trackingId}`);
    
    res.json({ success: true, message: 'Email sent successfully' });
  } catch (error) {
    console.error('Safety email error:', error);
    res.status(500).json({ error: 'Failed to send safety email' });
  }
});

// Get active safety tracking
app.get('/api/safety/active', (req, res) => {
  try {
    const userPhone = req.user?.phone || 'unknown';
    
    const tracking = db.prepare(`
      SELECT * FROM safety_tracking 
      WHERE user_phone = ? AND status = 'active' 
      ORDER BY created_at DESC LIMIT 1
    `).get(userPhone);
    
    if (!tracking) {
      return res.status(404).json({ error: 'No active tracking found' });
    }
    
    res.json({ success: true, tracking });
  } catch (error) {
    console.error('Get active tracking error:', error);
    res.status(500).json({ error: 'Failed to get active tracking' });
  }
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

