
// Load environment variables
require('dotenv').config();
const twilio = require('twilio');

// Read from .env
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_NUMBER;
const toNumber = process.env.ALERT_PHONE;

// Check if environment variables are loaded
if (!accountSid || !authToken || !fromNumber || !toNumber) {
    console.error("❌ Missing environment variables. Please check your .env file.");
    process.exit(1);
}

// Initialize Twilio client
const client = twilio(accountSid, authToken);

// Make the call
client.calls.create({
    url: 'http://demo.twilio.com/docs/voice.xml',
    to: toNumber,
    from: fromNumber
})
.then(call => console.log('✅ Call initiated. SID:', call.sid))
.catch(err => console.error('❌ Error making call:', err));


