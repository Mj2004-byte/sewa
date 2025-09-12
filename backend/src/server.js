// 1️⃣ Load environment variables first
require('dotenv').config({ path: __dirname + '/.env' });

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');

// Services
const { classifyIncident, classifyIncidentWithGoogle } = require('./services/classifier');
const { dispatchAlerts } = require('./services/dispatcher');
const { findNearbyServices } = require('./services/geo');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend
app.use(express.static(path.join(__dirname, '..', '..')));

// Upload folder
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `${unique}${ext}`);
  },
});
const upload = multer({ storage });

// Database setup
const dbPath = path.join(__dirname, '..', '..', 'sewa.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// JWT secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Google OAuth client
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

// Verify transporter
transporter.verify((err, success) => {
  if (err) console.error('❌ Email transporter failed:', err);
  else console.log('✅ Email transporter ready');
});

// ... rest of your server.js code remains unchanged



