// Google Places + fallback to OpenStreetMap Overpass for nearby services.
const axios = require('axios');

const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY;

async function geocodeIfNeeded(locationName, coords) {
  if (coords && typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
    return coords;
  }
  if (!locationName) return null;

  // Prefer Google Geocoding if key present, else Nominatim
  try {
    if (GOOGLE_PLACES_API_KEY) {
      const url = 'https://maps.googleapis.com/maps/api/geocode/json';
      const { data } = await axios.get(url, { params: { address: locationName, key: GOOGLE_PLACES_API_KEY } });
      const first = data.results && data.results[0];
      if (first && first.geometry && first.geometry.location) {
        return { latitude: first.geometry.location.lat, longitude: first.geometry.location.lng };
      }
    } else {
      const url = 'https://nominatim.openstreetmap.org/search';
      const { data } = await axios.get(url, { params: { q: locationName, format: 'json', limit: 1 } });
      if (Array.isArray(data) && data[0]) {
        return { latitude: parseFloat(data[0].lat), longitude: parseFloat(data[0].lon) };
      }
    }
  } catch (e) {
    // ignore, fallback to null
  }
  return null;
}

async function googlePlacesNearby({ lat, lng, type, keyword, radius = 5000 }) {
  if (!GOOGLE_PLACES_API_KEY) return [];
  try {
    const url = 'https://maps.googleapis.com/maps/api/place/nearbysearch/json';
    const params = { location: `${lat},${lng}`, key: GOOGLE_PLACES_API_KEY, radius };
    if (type) params.type = type;
    if (keyword) params.keyword = keyword;
    const { data } = await axios.get(url, { params });
    const places = Array.isArray(data.results) ? data.results.slice(0, 5) : [];

    // Fetch phone numbers via Place Details
    const detailed = [];
    for (const p of places) {
      const placeId = p.place_id;
      let phone;
      try {
        const dUrl = 'https://maps.googleapis.com/maps/api/place/details/json';
        const dParams = { place_id: placeId, key: GOOGLE_PLACES_API_KEY, fields: 'name,formatted_phone_number,international_phone_number' };
        const { data: d } = await axios.get(dUrl, { params: dParams });
        phone = (d.result && (d.result.international_phone_number || d.result.formatted_phone_number)) || undefined;
      } catch (_) {
        phone = undefined;
      }
      detailed.push({ name: p.name, phone });
    }
    return detailed;
  } catch (e) {
    return [];
  }
}

async function overpassNearby({ lat, lng, amenity, keyword, radius = 5000 }) {
  try {
    // Build simple Overpass query
    const around = `around:${radius},${lat},${lng}`;
    let filter = '';
    if (amenity) filter += `amenity=${amenity}`;
    if (keyword) filter += `${filter ? '|' : ''}${keyword}`; // simplistic
    const q = `[
      out:json
    ];(
      node["amenity"="${amenity}"](${around});
      way["amenity"="${amenity}"](${around});
      relation["amenity"="${amenity}"](${around});
    );out center;`;
    const url = 'https://overpass-api.de/api/interpreter';
    const { data } = await axios.post(url, q, { headers: { 'Content-Type': 'text/plain' } });
    const elements = data && data.elements ? data.elements.slice(0, 5) : [];
    return elements.map(el => ({ name: (el.tags && (el.tags.name || el.tags.operator)) || 'Unknown', phone: el.tags && el.tags.phone }));
  } catch (e) {
    return [];
  }
}

async function findNearbyServices(locationName, coords) {
  const resolved = await geocodeIfNeeded(locationName, coords);
  if (!resolved) return { police: [], hospitals: [], fireStations: [], electricity: [], veterinary: [], oldAgeHomes: [] };
  const { latitude: lat, longitude: lng } = resolved;

  // Try Google Places with types; fallback to Overpass for some
  const [police, hospitals, fireStations, veterinary, electricity, oldAgeHomes] = await Promise.all([
    googlePlacesNearby({ lat, lng, type: 'police' }),
    googlePlacesNearby({ lat, lng, type: 'hospital' }),
    googlePlacesNearby({ lat, lng, type: 'fire_station' }),
    googlePlacesNearby({ lat, lng, type: 'veterinary_care' }),
    googlePlacesNearby({ lat, lng, keyword: 'electricity supply' }),
    googlePlacesNearby({ lat, lng, keyword: 'old age home' }),
  ]);

  const fallbackIfEmpty = async (arr, amenity, keyword) => {
    if (arr && arr.length) return arr;
    if (amenity) return overpassNearby({ lat, lng, amenity });
    return [];
  };

  return {
    police: await fallbackIfEmpty(police, 'police'),
    hospitals: await fallbackIfEmpty(hospitals, 'hospital'),
    fireStations: await fallbackIfEmpty(fireStations, 'fire_station'),
    electricity: electricity || [],
    veterinary: await fallbackIfEmpty(veterinary, 'veterinary'),
    oldAgeHomes: oldAgeHomes || [],
  };
}

module.exports = { findNearbyServices };


