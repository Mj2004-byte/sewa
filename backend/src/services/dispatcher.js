// Dispatch alerts to appropriate services. Uses Twilio if configured; otherwise logs.
const axios = require('axios');

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM;

async function sendSms(to, body) {
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM) {
    // eslint-disable-next-line no-console
    console.log(`[DRY-RUN SMS] to=${to} body=${body}`);
    return { dryRun: true };
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
  const params = new URLSearchParams();
  params.append('To', to);
  params.append('From', TWILIO_FROM);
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
  return { message, count: results.length, results };
}

module.exports = { dispatchAlerts, sendSms };


