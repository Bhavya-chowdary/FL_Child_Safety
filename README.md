# SafePickup - AI-Based Smart Child Pickup and Security Management System

## Project Description

SafePickup is a full-stack college capstone prototype for secure child release management. It uses Express, SQLite, React, JWT, bcrypt, face-api.js, webcam capture, and optional Nodemailer email alerts.

## Technology Stack

- React 18/Vite and Tailwind CSS
- React Router, Recharts, and Lucide React
- Node.js and Express
- SQLite through better-sqlite3
- JWT and bcrypt
- face-api.js with browser camera access
- Nodemailer

## Installation

From the project root:

```powershell
npm install
npm run install:all
npm run dev
```

Or run separately:

```powershell
cd backend
npm install
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Demo Accounts

The SQLite database creates these automatically on first startup:

- Teacher: `teacher@school.com` / `Teacher@123`
- Parent: `parent@gmail.com` / `Parent@123`

## Webcam

Use a laptop camera or external USB webcam. Allow camera access when prompted by the browser. Browser access works on localhost or HTTPS. Keep the person centered in the rectangular guide and ensure even lighting.

## Face Models

The application loads official face-api.js Tiny Face Detector, Landmark, and Face Recognition models from:

`https://justadudewhohacks.github.io/face-api.js/models`

For offline use, download the model files into `frontend/public/models` and change `MODEL_URL` in `frontend/src/App.jsx` to `/models`.

## Email Configuration

Edit `backend/.env`:

```text
EMAIL_USER=your-gmail-address@gmail.com
EMAIL_PASSWORD=your-gmail-app-password
```

Use a Gmail app password. If email credentials are absent, notifications remain saved in SQLite and display `NOT_CONFIGURED` or `FAILED` rather than falsely claiming delivery.

## WhatsApp

WhatsApp support is intentionally not simulated. It can later be added through a separate WhatsApp Business Cloud API notification service.

## Security Note

This is a college demonstration prototype. A normal webcam, browser face detection, and Euclidean descriptor matching do not provide guaranteed identity, liveness, or production-grade spoofing prevention. Unknown or uncertain matches remain blocked. All face and approval decisions should be confirmed with human supervision.
"# FL_Child_Safety" 
