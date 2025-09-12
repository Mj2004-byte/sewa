const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

console.log('GMAIL_USER:', process.env.GMAIL_USER);
console.log('GMAIL_PASS:', process.env.GMAIL_PASS);
console.log('ADMIN_EMAIL:', process.env.ADMIN_EMAIL);
