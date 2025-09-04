const path = require('path');
const Database = require('./backend/node_modules/better-sqlite3');

try {
  const db = new Database(path.join(process.cwd(), 'sewa.db'));
  
  console.log('=== DATABASE TABLES ===');
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  console.log(tables);
  
  console.log('\n=== USERS TABLE ===');
  try {
    const users = db.prepare('SELECT * FROM users').all();
    console.log(users);
  } catch (e) {
    console.log('Users table error:', e.message);
  }
  
  console.log('\n=== OTPS TABLE ===');
  try {
    const otps = db.prepare('SELECT * FROM otps').all();
    console.log(otps);
  } catch (e) {
    console.log('OTPs table error:', e.message);
  }
  
  db.close();
} catch (e) {
  console.error('Database error:', e.message);
}
