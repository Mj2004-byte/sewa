const twilio = require('twilio');

// Twilio credentials (from Twilio console)
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioNumber = process.env.TWILIO_NUMBER; // e.g., "+12025550123"
const client = new twilio(accountSid, authToken);

async function makeCall(toNumber, messageText) {
  try {
    const call = await client.calls.create({
      to: toNumber,
      from: twilioNumber,
      twiml: `<Response><Say voice="alice">${messageText}</Say></Response>`
    });
    console.log("📞 Call initiated:", call.sid);
  } catch (err) {
    console.error("❌ Call failed:", err.message);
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

// Load env
dotenv.config({ path: path.join(__dirname, '.env') });

// Express setup
const app = express();
app.use(cors());
app.use(express.json());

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
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({ storage });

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
  created_at TEXT DEFAULT (datetime('now'))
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

// Dummy classifier
async function classifyIncident(imagePath) {
  return 'unknown'; // For testing, always send email
}

// Dummy dispatcher
async function dispatchAlerts(report) {
  return { count: 0, results: [] };
}

// Dummy nearby services
async function findNearbyServices(locationName, coords) {
  return [];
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

// Report endpoint
app.post('/api/report', upload.single('image'), async (req, res) => {
  try {
    const { locationName, phone, timestamp, latitude, longitude } = req.body;
    const imagePath = req.file ? req.file.path : null;

    if (!imagePath || !locationName || !phone || !timestamp) {
      return res.status(400).json({ error: 'image, locationName, phone, timestamp are required' });
    }

    const incident = await classifyIncident(imagePath);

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
      await makeCall(
    process.env.ALERT_PHONE, // your personal phone number, store in .env
    `Unclassified incident reported at ${locationName}, by ${phone}, on ${timestamp}. Please check your email.`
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

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

