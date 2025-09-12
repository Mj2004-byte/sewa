const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const db = new Database('sewa.db'); // ensure correct path
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

// Register endpoint (already existing, adjust if needed)
router.post('/register', async (req, res) => {
  const { name, phone, password } = req.body;
  if (!name || !phone || !password) return res.status(400).json({ error: 'missing_fields' });

  const hashed = await bcrypt.hash(password, 10);

  try {
    db.prepare('INSERT INTO users (name, phone, password) VALUES (?, ?, ?)').run(name, phone, hashed);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: 'user_exists' });
  }
});

// Login endpoint
router.post('/login', async (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) return res.status(400).json({ error: 'missing_fields' });

  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user) return res.status(401).json({ error: 'user_not_found' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'wrong_password' });

  const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token });
});

module.exports = router;

