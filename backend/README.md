# Emergency Report Backend

Accepts an image + metadata, classifies the incident, and dispatches alerts to nearby services.

## Install
```bash
cd backend
npm install
```

## Run
```bash
npm run dev
```
Server: http://localhost:3001

## API
POST `/api/report` (multipart/form-data)
- fields:
  - `image`: file (required)
  - `locationName`: string (required)
  - `phone`: string (required)
  - `timestamp`: ISO string (required)
  - `latitude`, `longitude`: optional numbers

Response:
```json
{
  "success": true,
  "incident": "traffic_accident",
  "dispatched": {
    "message": "...",
    "count": 2,
    "results": [ { "target": { "name": "Police Station ...", "phone": "+1..." }, "status": "sent" } ]
  }
}
```

## Env (.env in backend/)
```
PORT=3001
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM=+1...
# Optional: Google Places for real nearby lookup
GOOGLE_PLACES_API_KEY=AIza...
# Optional: Google Cloud Vision for image classification
# If using ADC (Application Default Credentials), ensure GOOGLE_APPLICATION_CREDENTIALS is set to your JSON key
# or run `gcloud auth application-default login`
GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account.json
```

If Twilio is not set, messages are logged to the console instead.

If Google Places API key is set, the server will look up nearby services:
- police (type=police)
- hospitals (type=hospital)
- fire stations (type=fire_station)
- veterinary care (type=veterinary_care)
- electricity supply and old age homes via keyword search (may have fewer phones). Fallback to OpenStreetMap Overpass for some categories when phone not available.

## Vision-based Classification
If `@google-cloud/vision` is installed and credentials are available (via `GOOGLE_APPLICATION_CREDENTIALS` or ADC),
the server will call Vision label detection on the uploaded image and map labels to incident types. If Vision is not
configured or inconclusive, it falls back to filename-based rules.
 - electricity supply and old age homes via keyword search (may have fewer phones). Fallback to OpenStreetMap Overpass for some categories when phone not available.

### Example .env
```
PORT=3001
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_FROM=+1xxxxxxxxxx
GOOGLE_PLACES_API_KEY=AIzaxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

