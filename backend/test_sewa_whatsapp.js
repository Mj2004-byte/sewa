require('dotenv').config();
const { sendWhatsApp, dispatchAlerts } = require('./src/services/dispatcher');

async function testSewaWhatsApp() {
  console.log('🧪 Testing SEWA WhatsApp Integration');
  console.log('===================================');
  
  console.log('\n📋 Current Configuration:');
  console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID || 'NOT SET');
  console.log('TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? 'SET' : 'NOT SET');
  console.log('TWILIO_WHATSAPP_FROM:', process.env.TWILIO_WHATSAPP_FROM || 'NOT SET');
  console.log('TWILIO_WHATSAPP_TO_FALLBACK:', process.env.TWILIO_WHATSAPP_TO_FALLBACK || 'NOT SET');
  
  // Test 1: Direct WhatsApp send (like your working example)
  console.log('\n🧪 Test 1: Direct WhatsApp Send');
  try {
    const result = await sendWhatsApp('whatsapp:+916287169669', '🧪 SEWA Test: Direct WhatsApp message from SEWA system');
    
    if (result.dryRun) {
      console.log('⚠️  Still in dry-run mode');
    } else {
      console.log('✅ WhatsApp message sent successfully!');
      console.log('📱 Message SID:', result.sid);
      console.log('📊 Status:', result.status);
    }
  } catch (error) {
    console.log('❌ Direct WhatsApp test failed:', error.message);
    if (error.response) {
      console.log('📊 Error Code:', error.response.data.code);
      console.log('📊 Error Message:', error.response.data.message);
    }
  }
  
  // Test 2: SEWA incident dispatch (unclassified incident)
  console.log('\n🧪 Test 2: SEWA Unclassified Incident Dispatch');
  try {
    const dispatchResult = await dispatchAlerts({
      incident: 'unknown', // This should trigger WhatsApp
      locationName: 'Test Location - SEWA System',
      phone: '+916287169669',
      timestamp: new Date().toLocaleString(),
      imagePath: 'test_unclassified.jpg', // No keywords = unclassified
      nearby: {} // No nearby services
    });
    
    console.log('📊 Dispatch Result Summary:');
    console.log('- Total alerts sent:', dispatchResult.count);
    console.log('- WhatsApp included:', dispatchResult.results.some(r => r.whatsapp));
    
    const whatsappResult = dispatchResult.results.find(r => r.whatsapp);
    if (whatsappResult) {
      if (whatsappResult.status === 'sent') {
        console.log('✅ SEWA WhatsApp dispatch successful!');
        console.log('📱 Check your WhatsApp for: "SEWA ALERT: Unclassified incident reported."');
      } else {
        console.log('❌ SEWA WhatsApp dispatch failed:', whatsappResult.error);
      }
    } else {
      console.log('⚠️  No WhatsApp dispatch found');
    }
    
  } catch (error) {
    console.log('❌ SEWA dispatch test failed:', error.message);
  }
  
  console.log('\n🎯 Next Steps:');
  console.log('1. If tests pass, submit a real incident report with filename like "test.jpg"');
  console.log('2. Check server logs for dispatch activity');
  console.log('3. Check your WhatsApp for SEWA alerts');
}

testSewaWhatsApp();



