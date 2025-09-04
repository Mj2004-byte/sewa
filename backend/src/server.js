const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const { classifyIncident } = require('./services/classifier');
const { dispatchAlerts, sendSms } = require('./services/dispatcher');
const { findNearbyServices } = require('./services/geo');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');

const app = express();
app.use(cors());
app.use(express.json());

// Serve frontend from project root and link nested `sewa/` assets
const projectRoot = path.resolve(__dirname, '..', '..');
const rootIndexHtml = path.join(projectRoot, 'index.html');
// Assets referenced as `src/...` and `public/...` in index.html live under `sewa/`
app.use('/src', express.static(path.join(projectRoot, 'sewa', 'src')));
app.use('/public', express.static(path.join(projectRoot, 'sewa', 'public')));
app.use('/sewa', express.static(path.join(projectRoot, 'sewa')));
// Expose uploads
app.use('/uploads', express.static(path.join(projectRoot, 'uploads')));

app.get('/', (req, res) => {
  res.sendFile(rootIndexHtml);
});

// File upload setup
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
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

// Health
app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// Auth
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
// SQLite setup
const dbPath = path.join(projectRoot, 'sewa.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT UNIQUE NOT NULL,
  name TEXT,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
)`);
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
db.exec(`CREATE TABLE IF NOT EXISTS report_recipients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL,
  target_name TEXT,
  target_phone TEXT,
  status TEXT,
  FOREIGN KEY (report_id) REFERENCES reports(id)
)`);

// OTP table: phone, code, purpose, expires_at, attempts
db.exec(`CREATE TABLE IF NOT EXISTS otps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER DEFAULT 0
)`);

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch (e) {
    return res.status(401).json({ error: 'unauthorized' });
  }
}

app.post('/api/auth/register', async (req, res) => {
  const { phone, name, password } = req.body || {};
  if (!phone || !password) return res.status(400).json({ error: 'phone and password required' });
  try {
    const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
    if (existing) return res.status(409).json({ error: 'user_exists' });
    const passwordHash = await bcrypt.hash(password, 10);
    db.prepare('INSERT INTO users (phone, name, password_hash) VALUES (?, ?, ?)').run(phone, name || '', passwordHash);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'db_error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { phone, password } = req.body || {};
  const user = db.prepare('SELECT id, phone, name, password_hash FROM users WHERE phone = ?').get(phone);
  if (!user) return res.status(401).json({ error: 'invalid_credentials' });
  const ok = await bcrypt.compare(password || '', user.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid_credentials' });
  const token = jwt.sign({ phone: user.phone, name: user.name || '' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// Request OTP for login or register
app.post('/api/auth/request-otp', (req, res) => {
  try {
    const { phone, purpose } = req.body || {};
    const normalized = String(phone||'').replace(/[^0-9+]/g,'');
    const e164 = /^\+\d{10,15}$/.test(normalized) ? normalized : (normalized.startsWith('+') ? normalized : (normalized.length===10 ? `+91${normalized}` : `+${normalized.replace(/\D/g,'')}`));
    if (!/^\+\d{10,15}$/.test(e164)) return res.status(400).json({ error: 'invalid_phone' });
    const p = purpose === 'register' ? 'register' : 'login';
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const ttlMs = 5 * 60 * 1000;
    const expiresAt = Date.now() + ttlMs;
    // Upsert strategy: remove previous active codes
    db.prepare('DELETE FROM otps WHERE phone = ? AND purpose = ?').run(e164, p);
    db.prepare('INSERT INTO otps (phone, code, purpose, expires_at) VALUES (?, ?, ?, ?)')
      .run(e164, code, p, expiresAt);
    const masked = e164.replace(/.(?=.{4})/g, '*');
    sendSms(e164, `SEWA ${p === 'register' ? 'registration' : 'login'} OTP: ${code}. Valid for 5 minutes.`)
      .catch(() => {});
    res.json({ success: true, sentTo: masked, expiresInSec: 300 });
  } catch (e) {
    res.status(500).json({ error: 'internal_error' });
  }
});

// Verify OTP and create/login user
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { phone, code, name } = req.body || {};
    const normalized = String(phone||'').replace(/[^0-9+]/g,'');
    const e164 = /^\+\d{10,15}$/.test(normalized) ? normalized : (normalized.startsWith('+') ? normalized : (normalized.length===10 ? `+91${normalized}` : `+${normalized.replace(/\D/g,'')}`));
    if (!phone || !code) return res.status(400).json({ error: 'missing_params' });
    const row = db.prepare('SELECT id, code, purpose, expires_at, attempts FROM otps WHERE phone = ? ORDER BY id DESC LIMIT 1').get(e164);
    if (!row) return res.status(400).json({ error: 'otp_not_found' });
    if (row.attempts >= 5) return res.status(429).json({ error: 'too_many_attempts' });
    if (Date.now() > Number(row.expires_at)) return res.status(400).json({ error: 'otp_expired' });
    const correct = String(row.code) === String(code);
    if (!correct) {
      db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE id = ?').run(row.id);
      return res.status(401).json({ error: 'invalid_otp' });
    }
    // OTP ok → ensure user exists for both login/register
    let user = db.prepare('SELECT id, phone, name FROM users WHERE phone = ?').get(e164);
    if (!user) {
      db.prepare('INSERT INTO users (phone, name, password_hash) VALUES (?, ?, ?)')
        .run(e164, name || '', await require('bcryptjs').hash(String(Math.random()), 6));
      user = db.prepare('SELECT id, phone, name FROM users WHERE phone = ?').get(e164);
    }
    // Consume OTP
    db.prepare('DELETE FROM otps WHERE id = ?').run(row.id);
    const token = jwt.sign({ phone: user.phone, name: user.name || '' }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { phone: user.phone, name: user.name || '' } });
  } catch (e) {
    res.status(500).json({ error: 'internal_error' });
  }
});

// DEV ONLY: get latest OTP for a phone (do not enable in production)
app.get('/api/dev/latest-otp', (req, res) => {
  try {
    const { phone } = req.query || {};
    if (!phone) return res.status(400).json({ error: 'phone_required' });
    const normalized = String(phone||'').replace(/[^0-9+]/g,'');
    const e164 = /^\+\d{10,15}$/.test(normalized) ? normalized : (normalized.startsWith('+') ? normalized : (normalized.length===10 ? `+91${normalized}` : `+${normalized.replace(/\D/g,'')}`));
    console.log('Looking for OTP for:', e164);
    const row = db.prepare('SELECT code, expires_at FROM otps WHERE phone = ? ORDER BY id DESC LIMIT 1').get(e164);
    if (!row) {
      console.log('No OTP found for:', e164);
      return res.status(404).json({ error: 'not_found' });
    }
    console.log('Found OTP:', row.code, 'for:', e164);
    res.json({ code: row.code, expiresAt: row.expires_at });
  } catch (e) {
    console.error('Dev OTP error:', e);
    res.status(500).json({ error: 'internal_error' });
  }
});

// DEV ONLY: list all OTPs (for debugging)
app.get('/api/dev/list-otps', (req, res) => {
  try {
    const rows = db.prepare('SELECT phone, code, purpose, expires_at FROM otps ORDER BY id DESC LIMIT 10').all();
    res.json({ otps: rows });
  } catch (e) {
    res.status(500).json({ error: 'internal_error' });
  }
});

// Admin: list registered users (requires auth)
app.get('/api/admin/users', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare('SELECT id, phone, name, created_at FROM users ORDER BY created_at DESC').all();
    res.json({ users: rows });
  } catch (e) {
    res.status(500).json({ error: 'db_error' });
  }
});

// Admin: list reports (requires auth)
app.get('/api/admin/reports', authMiddleware, (req, res) => {
  try {
    const reports = db.prepare(`SELECT id, phone, incident, location_name, latitude, longitude, image_path, created_at
      FROM reports ORDER BY created_at DESC`).all();
    const recipientsStmt = db.prepare(`SELECT target_name, target_phone, status FROM report_recipients WHERE report_id = ?`);
    const out = reports.map(r => ({
      ...r,
      recipients: recipientsStmt.all(r.id)
    }));
    res.json({ reports: out });
  } catch (e) {
    res.status(500).json({ error: 'db_error' });
  }
});

// Upload endpoint: expects multipart/form-data with fields: image, locationName, phone, timestamp
app.post('/api/report', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { locationName, phone, timestamp, latitude, longitude } = req.body;
    const imagePath = req.file ? req.file.path : null;
    if (!imagePath || !locationName || !phone || !timestamp) {
      return res.status(400).json({ error: 'image, locationName, phone, timestamp are required' });
    }

    // Debug log
    // eslint-disable-next-line no-console
    console.log('[REPORT] incoming', { phone, locationName, timestamp, imagePath, latitude, longitude });

    const incident = await classifyIncident(imagePath);

    const coords = (latitude && longitude)
      ? { latitude: Number(latitude), longitude: Number(longitude) }
      : null;
    const nearby = await findNearbyServices(locationName, coords);

    const dispatchResult = await dispatchAlerts({
      incident,
      locationName,
      phone,
      timestamp,
      imagePath,
      nearby,
    });

    // Persist report and recipients
    const tx = db.transaction((rep, recipients) => {
      const { lastInsertRowid } = db.prepare(`INSERT INTO reports (phone, incident, location_name, latitude, longitude, image_path)
        VALUES (?, ?, ?, ?, ?, ?)`)
        .run(phone, incident, locationName, coords ? coords.latitude : null, coords ? coords.longitude : null, imagePath);
      const reportId = Number(lastInsertRowid);
      const ins = db.prepare(`INSERT INTO report_recipients (report_id, target_name, target_phone, status) VALUES (?, ?, ?, ?)`);
      for (const r of recipients) {
        ins.run(reportId, (r.target && r.target.name) || null, (r.target && r.target.phone) || null, r.status || null);
      }
      return reportId;
    });

    const recipients = (dispatchResult && dispatchResult.results) || [];
    const reportId = tx({}, recipients);

    // eslint-disable-next-line no-console
    console.log('[REPORT] classified', incident, 'dispatched', dispatchResult && dispatchResult.count, 'reportId', reportId);

    res.json({ success: true, reportId, incident, dispatched: dispatchResult });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    res.status(500).json({ error: 'internal_error' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${PORT}`);
});

module.exports = app;

