# SafeHood — Neighbourhood Safety Audit and Improvement Tracker

A full-stack civic web platform built as **three separate panel websites** sharing **one backend API and one MongoDB database**:
1. **User Panel Website** (`VITE_PANEL=user`) — Citizens report safety problems with photos and OpenStreetMap pins, and track repairs.
2. **Admin Panel Website** (`VITE_PANEL=admin`) — Admins view dashboard counts (including Total Users & Total Employees), verify/assign complaints, create worker accounts, and approve completion photos.
3. **Management Panel Website** (`VITE_PANEL=management`) — Field workers view assigned tasks sorted by priority and upload completion proof photos.

---

## Tech Stack
- **Frontend:** React (Vite), React Router, Plain CSS, Leaflet (`react-leaflet`) + OpenStreetMap
- **Backend:** Node.js, Express, Mongoose, Multer, JSON Web Token (`jsonwebtoken`)
- **Database:** MongoDB Atlas (M0 Free Tier)
- **Image Storage:** Cloudinary (Free Tier)
- **Hosting (Free):** 3 Vercel/Netlify Projects (Frontend) + 1 Render Service (Backend) + MongoDB Atlas (Database)

---

## Project Structure
```text
SafeHood/
├── backend/
│   ├── config/          # db.js & cloudinary.js
│   ├── middleware/      # auth.js (JWT + role checks) & upload.js (Multer 5 MB limit)
│   ├── models/          # User, Complaint, Notification, ContactMessage
│   ├── routes/          # auth, complaints, users, notifications, contact
│   ├── seed.js          # Seeds default Admin & Worker accounts
│   ├── server.js        # Express entry point
│   └── .env.example
├── frontend/
│   ├── public/_redirects # Netlify SPA routing support
│   ├── vercel.json       # Vercel SPA routing support
│   ├── src/
│   │   ├── components/  # Navbar, ProtectedRoute, LocationPicker, DashboardSummary, AdminWorkersTab, etc.
│   │   ├── context/     # AuthContext & LangContext (English/Hindi)
│   │   ├── pages/       # Login, UserPanel, AdminPanel, ManagementPanel, MapView, etc.
│   │   └── utils/       # api.js, leafletIcon.js, panelConfig.js, translations.js
│   └── .env.example
└── README.md
```

---

## Local Setup & Run

### 1. Backend
```powershell
cd backend
npm install
Copy-Item .env.example .env
```
Fill in `backend/.env` with `MONGO_URI`, `JWT_SECRET`, `CLOUDINARY_*`, and `CLIENT_URL=http://localhost:5173,http://localhost:5174,http://localhost:5175`.

Seed default Admin and Worker accounts:
```powershell
npm run seed
npm start
```

### 2. Frontend (Run 1 or all 3 Separate Panel Websites Locally)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
```
Open 3 terminals to run all 3 websites side by side:
* **User Website (`http://localhost:5173`):**
  ```powershell
  $env:VITE_PANEL="user"; npm run dev -- --port 5173
  ```
* **Admin Website (`http://localhost:5174`):**
  ```powershell
  $env:VITE_PANEL="admin"; npm run dev -- --port 5174
  ```
* **Management Website (`http://localhost:5175`):**
  ```powershell
  $env:VITE_PANEL="management"; npm run dev -- --port 5175
  ```

---

## Seeded Demo Accounts
| Role | Name | Email | Phone | Password | Website |
| --- | --- | --- | --- | --- | --- |
| Admin | Civic Admin | `admin@safehood.local` | `9999999999` | `Admin@123` | Admin Website |
| Worker 1 | Ramesh Kumar | `ramesh@safehood.local` | `9888888881` | `Worker@123` | Management Website |
| Worker 2 | Suresh Patel | `suresh@safehood.local` | `9888888882` | `Worker@123` | Management Website |
| Citizen | *(Register on User Site)* | *(Any email)* | *(10 digits: 6/7/8/9...)* | *(Your password)* | User Website |
