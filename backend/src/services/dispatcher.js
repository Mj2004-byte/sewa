// Dispatch alerts to appropriate services. Uses Twilio if configured; otherwise logs.
const axios = require('axios');
const twilio = require('twilio');

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM;
const TWILIO_MESSAGING_SERVICE_SID = process.env.TWILIO_MESSAGING_SERVICE_SID;
const TWILIO_NUMBER = process.env.TWILIO_NUMBER;
// WhatsApp via Twilio Sandbox or approved sender
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';
// Fallback WhatsApp recipient for unspecified incidents
const TWILIO_WHATSAPP_TO_FALLBACK = process.env.TWILIO_WHATSAPP_TO_FALLBACK || '';

// Initialize Twilio client for voice calls
const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

async function sendSms(to, body) {
  const hasTwilioCreds = !!(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN);
  const hasSender = !!(TWILIO_FROM || TWILIO_MESSAGING_SERVICE_SID);
  if (!hasTwilioCreds || !hasSender) {
    // eslint-disable-next-line no-console
    console.log(`[DRY-RUN SMS] to=${to} body=${body}`);
    return { dryRun: true };
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
  const params = new URLSearchParams();
  params.append('To', to);
  if (TWILIO_MESSAGING_SERVICE_SID) {
    params.append('MessagingServiceSid', TWILIO_MESSAGING_SERVICE_SID);
  } else {
    params.append('From', TWILIO_FROM);
  }
  params.append('Body', body);

  const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
  const { data } = await axios.post(url, params, {
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });
  return data;
}

async function sendWhatsApp(to, body) {
  const hasCreds = !!(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN);
  const from = TWILIO_WHATSAPP_FROM;
  if (!hasCreds || !from || !to) {
    // eslint-disable-next-line no-console
    console.log(`[DRY-RUN WHATSAPP] to=${to||'-'} body=${body}`);
    return { dryRun: true };
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
  const params = new URLSearchParams();
  params.append('To', to.startsWith('whatsapp:') ? to : `whatsapp:${to}`);
  params.append('From', from);
  params.append('Body', body);
  const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
  const { data } = await axios.post(url, params, {
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return data;
}

// Voice call for emergency services
async function callEmergencyService(phoneNumber, incidentType, imageDetails = {}) {
  console.log("📞 Calling emergency service:", phoneNumber, "for incident:", incidentType);

  if (!TWILIO_NUMBER) {
    console.error("❌ Twilio 'from' number is undefined!");
    return { success: false, error: 'No Twilio number configured' };
  }

  if (!phoneNumber) {
    console.error("❌ Emergency service phone number is undefined!");
    return { success: false, error: 'No phone number provided' };
  }

  try {
    const location = imageDetails.location || 'Unknown Location';
    const reporter = imageDetails.reporter || 'Unknown Reporter';
    const timestamp = imageDetails.timestamp || 'Unknown Time';
    const imageFile = imageDetails.imagePath ? require('path').basename(imageDetails.imagePath) : 'Image Attached';
    
    // Create incident-specific message
    let incidentDescription = '';
    switch (incidentType) {
      case 'fire':
        incidentDescription = 'Fire emergency';
        break;
      case 'veterinary_accident':
        incidentDescription = 'Animal emergency';
        break;
      case 'traffic_accident':
        incidentDescription = 'Traffic accident';
        break;
      case 'pothole':
        incidentDescription = 'Pothole report';
        break;
      case 'garbage':
        incidentDescription = 'Garbage/Waste report';
        break;
      case 'sewage':
        incidentDescription = 'Sewage/Water issue report';
        break;
      default:
        incidentDescription = 'Emergency incident';
    }
    
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice" language="en-US" rate="0.8">
    SEWA Emergency Alert. This is an automated call from the SEWA emergency response system.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    ${incidentDescription} has been reported at ${location}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Reporter phone number: ${reporter}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Time of incident: ${timestamp}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Image file: ${imageFile}.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    Please check your email immediately for the complete image and detailed information.
  </Say>
  <Pause length="3"/>
  <Say voice="alice" language="en-US" rate="0.8">
    This is an automated alert. Goodbye.
  </Say>
</Response>`;
    
    const call = await client.calls.create({
      twiml: twiml,
      to: phoneNumber,
      from: TWILIO_NUMBER,
      statusCallback: `${process.env.BASE_URL || 'http://localhost:3001'}/call-status`,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });
    console.log("📞 Emergency call started, SID:", call.sid);
    console.log("📞 Calling:", phoneNumber, "for", incidentType);
    return { success: true, callSid: call.sid };
  } catch (err) {
    console.error("❌ Emergency call failed:", err.message);
    return { success: false, error: err.message };
  }
}

function buildMessage({ incident, locationName, phone, timestamp }) {
  return `Emergency Report\nType: ${incident}\nLocation: ${locationName}\nReporter: ${phone}\nTime: ${timestamp}`;
}

function getTargetsForIncident(incident, nearby) {
  const targets = [];
  const { police = [], hospitals = [], fireStations = [], electricity = [], veterinary = [], municipality = [] } = nearby || {};

  switch (incident) {
    case 'fire':
      targets.push(...fireStations, ...police, ...hospitals, ...electricity);
      break;
    case 'veterinary_accident':
      targets.push(...police, ...veterinary);
      break;
    case 'traffic_accident':
      targets.push(...police, ...hospitals);
      break;
    case 'pothole':
      targets.push(...municipality, ...police);
      break;
    case 'garbage':
      targets.push(...municipality, ...police);
      break;
    case 'sewage':
      targets.push(...municipality, ...police);
      break;
    default:
      targets.push(...police);
  }
  return targets;
}

async function dispatchAlerts({ incident, locationName, phone, timestamp, imagePath, nearby }) {
  const message = buildMessage({ incident, locationName, phone, timestamp });
  const targets = getTargetsForIncident(incident, nearby);
  const results = [];
  const validTargets = targets.filter(t => t && t.phone);
  
  // Image details for voice calls
  const imageDetails = {
    location: locationName,
    reporter: phone,
    timestamp: timestamp,
    imagePath: imagePath
  };
  
  for (const target of validTargets) {
    try {
      // Send SMS
      const smsRes = await sendSms(target.phone, message);
      results.push({ target, type: 'sms', status: 'sent', res: smsRes });
      
      // Also make voice call for classified incidents
      if (incident && incident !== 'unknown' && incident !== 'unclassified') {
        console.log(`📞 Making voice call to ${target.name || 'Emergency Service'} for ${incident}`);
        const callRes = await callEmergencyService(target.phone, incident, imageDetails);
        if (callRes.success) {
          results.push({ target, type: 'call', status: 'sent', callSid: callRes.callSid });
        } else {
          results.push({ target, type: 'call', status: 'failed', error: callRes.error });
        }
      }
    } catch (err) {
      results.push({ target, type: 'sms', status: 'failed', error: err.message });
    }
  }
  // WhatsApp fallback for unspecified/unclassified incidents or when no targets resolved
  const unspecified = !incident || incident === 'unclassified' || incident === 'unknown';
  console.log('[DISPATCH] WhatsApp check:', { 
    unspecified, 
    incident, 
    resultsLength: results.length, 
    hasFallback: !!TWILIO_WHATSAPP_TO_FALLBACK 
  });
  
  if ((unspecified || results.length === 0) && TWILIO_WHATSAPP_TO_FALLBACK) {
    console.log('[DISPATCH] Sending WhatsApp for unclassified incident');
    try {
      const waMsg = unspecified ? 'SEWA ALERT: Unclassified incident reported.' : 'SEWA ALERT: Incident reported to no specific targets.';
      const waRes = await sendWhatsApp(TWILIO_WHATSAPP_TO_FALLBACK, `${waMsg}\nLocation: ${locationName}\nReporter: ${phone}`);
      console.log('[DISPATCH] WhatsApp sent successfully:', waRes.sid || 'dry-run');
      results.push({ whatsapp: true, target: { phone: TWILIO_WHATSAPP_TO_FALLBACK }, status: 'sent', res: waRes });
    } catch (err) {
      console.log('[DISPATCH] WhatsApp failed:', err.message);
      results.push({ whatsapp: true, target: { phone: TWILIO_WHATSAPP_TO_FALLBACK }, status: 'failed', error: err.message });
    }
  } else {
    console.log('[DISPATCH] WhatsApp not triggered:', { 
      reason: !unspecified ? 'classified' : !TWILIO_WHATSAPP_TO_FALLBACK ? 'no fallback' : 'has targets' 
    });
  }
  return { message, count: results.length, results };
}

module.exports = { dispatchAlerts, sendSms, sendWhatsApp, callEmergencyService };


