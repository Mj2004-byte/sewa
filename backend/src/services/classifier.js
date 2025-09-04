// Simple rule-based classifier stub.
// Returns one of: 'fire', 'veterinary_accident', 'traffic_accident', 'missing_person', 'unknown'

const path = require('path');

async function classifyIncident(imagePath) {
  // TODO: Plug in a real model or API. For now, rule-based via filename hints.
  const basename = path.basename(imagePath).toLowerCase();
  if (basename.includes('fire')) return 'fire';
  if (basename.includes('vet') || basename.includes('animal')) return 'veterinary_accident';
  if (basename.includes('traffic') || basename.includes('crash') || basename.includes('accident')) return 'traffic_accident';
  if (basename.includes('missing') || basename.includes('lost') || basename.includes('child') || basename.includes('old')) return 'missing_person';
  return 'unknown';
}

module.exports = { classifyIncident };


// Add Google Cloud Vision API support for image classification

// Assumes @google-cloud/vision is installed and GOOGLE_APPLICATION_CREDENTIALS is set in env

async function classifyIncidentWithGoogle(imagePath) {
  // Lazy require to avoid import at top
  const vision = require('@google-cloud/vision');
  const client = new vision.ImageAnnotatorClient();

  // Detect labels in the image
  const [result] = await client.labelDetection(imagePath);
  const labels = result.labelAnnotations.map(label => label.description.toLowerCase());

  // Simple mapping from labels to incident types
  if (labels.some(l => l.includes('fire') || l.includes('flame') || l.includes('smoke'))) {
    return 'fire';
  }
  if (labels.some(l => l.includes('animal')||l.includes|| l.includes('dog') || l.includes('cat') || l.includes('veterinary'))) {
    return 'veterinary_accident';
  }
  if (labels.some(l => l.includes('car accident') || l.includes('traffic') || l.includes('crash') || l.includes('vehicle accident'))) {
    return 'traffic_accident';
  }
  if (labels.some(l => l.includes('missing person') || l.includes('lost') || l.includes('child') || l.includes('elderly'))) {
    return 'missing_person';
  }
  return 'unknown';
}

module.exports.classifyIncidentWithGoogle = classifyIncidentWithGoogle;
