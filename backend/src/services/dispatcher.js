// Dispatch alerts to appropriate services. Uses Twilio if configured; otherwise logs.
const axios = require('axios');

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM;
const TWILIO_MESSAGING_SERVICE_SID = process.env.TWILIO_MESSAGING_SERVICE_SID;
// WhatsApp via Twilio Sandbox or approved sender
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';
// Fallback WhatsApp recipient for unspecified incidents
const TWILIO_WHATSAPP_TO_FALLBACK = process.env.TWILIO_WHATSAPP_TO_FALLBACK || '';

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

function buildMessage({ incident, locationName, phone, timestamp }) {
  return `Emergency Report\nType: ${incident}\nLocation: ${locationName}\nReporter: ${phone}\nTime: ${timestamp}`;
}

function getTargetsForIncident(incident, nearby) {
  const targets = [];
  const { police = [], hospitals = [], fireStations = [], electricity = [], veterinary = [], oldAgeHomes = [] } = nearby || {};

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
    case 'missing_person':
      targets.push(...police, ...oldAgeHomes);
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
  for (const target of validTargets) {
    try {
      const res = await sendSms(target.phone, message);
      results.push({ target, status: 'sent', res });
    } catch (err) {
      results.push({ target, status: 'failed', error: err.message });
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

module.exports = { dispatchAlerts, sendSms, sendWhatsApp };


