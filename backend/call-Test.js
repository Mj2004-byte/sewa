// backend/call-test.js
const twilio = require('twilio');
require('dotenv').config();

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioNumber = process.env.TWILIO_NUMBER;  // e.g. "+12025550123"
const client = new twilio(accountSid, authToken);
console.log("SID:", process.env.TWILIO_ACCOUNT_SID);
console.log("Token:", process.env.TWILIO_AUTH_TOKEN);


// Change this to your personal phone number
const toNumber = process.env.ALERT_PHONE || '+91XXXXXXXXXX';

client.calls
  .create({
    to: toNumber,
    from: twilioNumber,
    twiml: '<Response><Say voice="alice">Hello! This is a test call from your SEWA backend.</Say></Response>'
  })
  .then(call => console.log('📞 Call started, SID:', call.sid))
  .catch(err => console.error('❌ Call failed:', err));
