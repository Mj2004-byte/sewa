require('dotenv').config({ path: './backend/.env' });
const { sendWhatsApp } = require('./backend/src/services/dispatcher');

async function testWhatsApp() {
  console.log('🧪 Testing WhatsApp functionality...');
  console.log('📱 Sending test message to: whatsapp:+916287169668');
  
  try {
    const result = await sendWhatsApp('whatsapp:+916287169668', '🧪 SEWA Test: WhatsApp integration is working!');
    
    if (result.dryRun) {
      console.log('⚠️  WhatsApp is in dry-run mode. Check your Twilio sandbox setup.');
    } else {
      console.log('✅ WhatsApp message sent successfully!');
      console.log('📋 Message SID:', result.sid);
    }
  } catch (error) {
    console.error('❌ WhatsApp test failed:', error.message);
    if (error.response) {
      console.error('📊 Error details:', error.response.data);
      
      if (error.response.data.code === 63007) {
        console.log('\n🔧 SOLUTION:');
        console.log('1. Go to https://console.twilio.com');
        console.log('2. Navigate to Messaging → Try it out → Send a WhatsApp message');
        console.log('3. Find your sandbox join code');
        console.log('4. Send a WhatsApp message to +14155238886 with: join <your-code>');
        console.log('5. Wait for confirmation, then run this test again');
      }
    }
  }
}

testWhatsApp();



