# Sewa

Emergency reporting demo: capture a photo, auto-capture GPS/address, and notify nearby services.

## Backend (Node/Express)
1) Setup
```bash
cd backend
npm install
```

2) Env (`backend/.env`)
```
PORT=3001

# Email Configuration (Required for unclassified incident notifications)
GMAIL_USER=your-email@gmail.com
GMAIL_PASS=your-app-password
ADMIN_EMAIL=admin@yourdomain.com

# Twilio (optional for real SMS)
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM=+1...

# Google Places (optional for real nearby lookup)
GOOGLE_PLACES_API_KEY=AIza...

# Google Cloud Vision API (optional for image classification)
GOOGLE_APPLICATION_CREDENTIALS=path/to/your/service-account-key.json
GOOGLE_CLIENT_ID=your-google-client-id
```

3) Run
```bash
npm run dev
# if nodemon not found:
# npm install -D nodemon
# then re-run: npm run dev
```
Server: http://localhost:3001

### API
POST `/api/report` (multipart/form-data)
- image: file
- locationName: string
- phone: string
- timestamp: ISO string
- latitude, longitude: optional numbers

## Frontend (Static HTML)
Open `index.html` in a browser.
- Enter a valid +91 phone number
- Click the camera icon and take/select a photo
- You will see “Sending report...” and a result alert

## What Happens
- Frontend posts image + metadata to the backend
- Backend classifies the incident, finds nearby services (Google Places if key set; fallback to OSM for some), and sends SMS via Twilio (or logs if Twilio not configured)

## Troubleshooting
- "'nodemon' is not recognized": run `cd backend && npm install -D nodemon`
- "Cannot find module 'express'": run `cd backend && npm install`
- CORS or network errors: ensure backend is running at `http://localhost:3001`





















