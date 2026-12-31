# ElderCare – Senior Citizen Care & Personal Assistant Booking System

A complete full-stack web application for booking personal assistants for senior citizens. Built as a college mini project.

## Features

- **Two user roles**: Senior Citizen & Personal Assistant (separate registration, login, dashboards)
- **Service catalog**: 8 care services with prices
- **Full booking workflow**: Request → Accept/Reject → Status updates → Location tracking → Payment → Rating
- **Live / Demo location tracking** with Leaflet.js + OpenStreetMap + Browser Geolocation API
- **Simulated payment gateway** (UPI / Card / Cash – DEMO only)
- **Ratings & feedback** (1–5 stars)
- **SQLite database** with persistence
- **Secure auth**: bcrypt password hashing + express-session
- **Modern responsive UI** (dark teal theme, large readable controls)

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | HTML5, CSS3, JavaScript             |
| Backend   | Node.js, Express.js                 |
| Database  | SQLite (better-sqlite3)             |
| Maps      | Leaflet.js + OpenStreetMap          |
| Auth      | bcryptjs + express-session          |
| Icons     | Font Awesome 6                      |

## Requirements

- **Node.js** 16 or higher (LTS recommended)
- **npm** (comes with Node.js)
- A modern browser (Chrome / Edge / Firefox)
- Windows / macOS / Linux

## Installation (Windows – VS Code + PowerShell)

### 1. Install Node.js (if not already installed)

1. Go to https://nodejs.org/
2. Download the **LTS** version
3. Run the installer and accept defaults
4. Open **PowerShell** and verify:

```powershell
node -v
npm -v
```

### 2. Extract the project

1. Extract `ElderCare.zip` to a folder, e.g. `C:\Projects\ElderCare`
2. Open the folder in **VS Code** (File → Open Folder)

### 3. Install dependencies

Open the integrated terminal in VS Code (`` Ctrl+` ``) or PowerShell, then:

```powershell
cd C:\Projects\ElderCare
npm install
```

This installs Express, better-sqlite3, bcryptjs, etc.

> **Note:** `better-sqlite3` needs native compilation. On Windows you may need the “Desktop development with C++” workload from Visual Studio Build Tools if install fails. Most systems work without extra steps.

### 4. Seed demo data

```powershell
npm run seed
```

This creates the SQLite database and inserts demo users, services, sample bookings, payments and ratings.

To fully reset the database later:

```powershell
npm run reset-db
```

### 5. Start the server

```powershell
npm start
```

You should see:

```
========================================
  ElderCare server running!
  Open: http://localhost:3000
========================================
```

### 6. Open in browser

Go to: **http://localhost:3000**

## Demo Login Credentials

### Senior Citizens

| Email              | Password    | Name         |
|--------------------|-------------|--------------|
| senior1@demo.com   | Senior@123  | Kamala Devi  |
| senior2@demo.com   | Senior@123  | Ramesh Iyer  |

### Personal Assistants

| Email                 | Password    | Name          |
|-----------------------|-------------|---------------|
| assistant1@demo.com   | Assist@123  | Priya Sharma  |
| assistant2@demo.com   | Assist@123  | Arjun Kumar   |
| assistant3@demo.com   | Assist@123  | Lakshmi Nair  |

## Suggested Demo Flow (for presentation)

1. **Login as Senior** (`senior1@demo.com` / `Senior@123`)
2. Go to **Services** → Book a new service (e.g. Medicine Pickup)
3. **Logout** → **Login as Assistant** (`assistant1@demo.com` / `Assist@123`)
4. Accept the pending request
5. Click **Share Live** or **Demo Mode** for location (Demo Mode is recommended if GPS is blocked)
6. Update status: On the way → Arrived → Service started → Complete Service
7. **Logout** → Login as the same Senior
8. Open the request → **Pay Now** (DEMO payment) → **Rate** the assistant
9. Show Assistant dashboard ratings and completed count

## Project Structure

```
ElderCare/
├── frontend/
│   ├── index.html              # Homepage
│   ├── login.html
│   ├── register.html
│   ├── senior-dashboard.html
│   ├── assistant-dashboard.html
│   ├── services.html
│   ├── booking.html
│   ├── tracking.html
│   ├── payment.html
│   ├── rating.html
│   ├── profile.html
│   ├── css/style.css
│   └── js/api.js
├── backend/
│   ├── server.js
│   ├── routes/                 # auth, requests, location, payments, ratings, profile, services
│   └── middleware/auth.js
├── database/
│   ├── database.js             # Schema & init
│   ├── seed.js                 # Demo data
│   └── eldercare.db            # Created on first run / seed
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## API Overview (for reference)

| Method | Endpoint                        | Description                    |
|--------|---------------------------------|--------------------------------|
| POST   | /api/auth/register              | Register senior or assistant   |
| POST   | /api/auth/login                 | Login                          |
| POST   | /api/auth/logout                | Logout                         |
| GET    | /api/auth/me                    | Current user                   |
| GET    | /api/services                   | List services                  |
| POST   | /api/requests                   | Create booking (senior)        |
| GET    | /api/requests/my                | My requests                    |
| POST   | /api/requests/:id/accept        | Accept (assistant)             |
| POST   | /api/requests/:id/reject        | Reject (assistant)             |
| POST   | /api/requests/:id/status        | Update status                  |
| POST   | /api/location/update            | Share location                 |
| GET    | /api/location/:requestId        | Get latest location            |
| POST   | /api/payments                   | Demo payment                   |
| POST   | /api/ratings                    | Submit rating                  |

## Troubleshooting

**Port 3000 already in use**

```powershell
# Change port
$env:PORT=3001; npm start
```

Then open http://localhost:3001

**better-sqlite3 install fails on Windows**

Install Visual Studio Build Tools with “Desktop development with C++”, then:

```powershell
npm install --build-from-source
```

Or use a prebuilt Node version matching the binary.

**Location not showing**

- Browser must allow location permission, **or**
- Use the **Demo Mode** button on the assistant dashboard (clearly labelled as simulation)

**Database locked / old data**

```powershell
npm run reset-db
npm start
```

**Session / login issues**

Clear browser cookies for localhost and try again. Use the exact demo credentials (case-sensitive).

## Notes for Evaluation

- All data persists in SQLite (`database/eldercare.db`)
- Passwords are hashed with bcrypt (never stored in plain text)
- Payment is clearly labelled **DEMO** – no real money or credentials
- Location sharing requires assistant consent; stops when service is completed
- Demo Mode for location is explicitly marked so it is not confused with real GPS

## License

MIT – for educational / college project use.
