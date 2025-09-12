require('dotenv').config({ path: './backend/.env' });
const { sendWhatsApp } = require('./backend/src/services/dispatcher');

async function testWhatsApp() {
  console.log('Testing WhatsApp functionality...');
  console.log('Environment variables:');
  console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID ? 'SET' : 'NOT SET');
  console.log('TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? 'SET' : 'NOT SET');
  console.log('TWILIO_WHATSAPP_FROM:', process.env.TWILIO_WHATSAPP_FROM);
  console.log('TWILIO_WHATSAPP_TO_FALLBACK:', process.env.TWILIO_WHATSAPP_TO_FALLBACK);
  
  try {
    const result = await sendWhatsApp('whatsapp:+916287169668', 'Test message from SEWA system');
    console.log('WhatsApp result:', result);
    
    if (result.dryRun) {
      console.log('⚠️  WhatsApp is in dry-run mode. Check your Twilio credentials.');
    } else {
      console.log('✅ WhatsApp message sent successfully!');
    }
  } catch (error) {
    console.error('❌ WhatsApp test failed:', error.message);
  }
}

testWhatsApp();
