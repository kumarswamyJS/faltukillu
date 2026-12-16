# Davangere Civic Complaint Intelligence & Prioritization System

An AI-powered civic grievance triage, geospatial-semantic deduplication, and priority command platform built for **Davangere Municipal Corporation** on a 100% free-tier cloud stack.

## Key Features

- **Multimodal AI Triage (`@google/genai`):** Analyzes citizen complaint photos and descriptions using `gemini-3.5-flash-lite` (with an automatic multi-model fallback chain for `503`/`429` resilience) and strict JSON `responseSchema` output to classify category, severity (`1–10`), department, location sensitivity, and validity (`is_valid_civic_issue`).
- **Geospatial + Semantic Duplicate Clustering:** Filters open same-category issues within a **100-meter Haversine radius** and uses Gemini semantic verification to merge duplicate reports into a single **Master Complaint Cluster**, boosting community priority instead of creating duplicate tickets.
- **Deterministic Priority & Escalation Engine:**
  `Priority Score = (severity_score * 10) + sensitivity_bonus + (report_count * 5) + (pending_days * 3)`
  Ranks issues into **High** (`>= 75`), **Medium** (`40–74`), and **Low** (`< 40`) tiers with live pending-days escalation.
- **Dual-Role Portals:**
  - **Citizen Portal (`/citizen/*`):** Google OAuth sign-in (Supabase Auth), client-side image compression, interactive Leaflet/OpenStreetMap pin & GPS picker, live AI classification card, vertical resolution stepper, analytics, and notifications.
  - **Official Command Center (`/admin/*`):** KPI sparklines, hotspot heat-glow map, Chart.js trend & category analytics, grouped citizen report inspection, CSV export, and one-click status/department updates with citizen notification fan-out.

## Tech Stack

- **Frontend (`client/`):** React 18, Vite 7, Tailwind CSS 3, React Router v6, Leaflet (`react-leaflet`), Chart.js (`react-chartjs-2`), Supabase JS (`@supabase/supabase-js`) — deployed on **Vercel**.
- **Backend (`server/`):** Node.js (ESM), Express 4, `@google/genai`, `@supabase/supabase-js`, Multer, JWT, Helmet, Morgan — deployed on **Render**.
- **Database, Auth & Storage:** **Supabase** (PostgreSQL, Google OAuth 2.0, and `complaint-photos` Storage bucket).

## Project Structure

```text
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/         # ShellLayout, AdminHotspotMap, ComplaintDetailModal, CivicArtwork
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── lib/                # api.js, supabase.js, imageCompression.js
│   │   └── pages/              # LoginPage, citizen/*, admin/*
│   └── vercel.json             # SPA rewrite rules
├── server/                     # Node.js + Express API
│   ├── src/
│   │   ├── config/             # env.js, supabase.js
│   │   ├── middleware/         # auth.js (Citizen Supabase JWT + Official JWT)
│   │   ├── routes/             # auth.js, complaints.js, dashboard.js, notifications.js
│   │   ├── services/           # gemini.js (triage + duplicate check + fallback chain)
│   │   └── utils/              # priority.js (Haversine + priority & escalation)
│   └── supabase/schema.sql     # Idempotent PostgreSQL tables & storage policies
└── PROJECT_PRESENTATION_GUIDE.md
```

## Local Setup

### 1. Database & Storage Setup (Supabase)
1. Create a Supabase project and enable **Google OAuth** under **Authentication -> Providers**.
2. Open **SQL Editor** and run [`server/supabase/schema.sql`](server/supabase/schema.sql) to create `complaint_clusters`, `citizen_reports`, `cluster_status_history`, `notifications`, and the `complaint-photos` storage bucket.

### 2. Backend (`server/`)
```bash
cd server
cp .env.example .env   # Fill in GEMINI_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY, JWT_SECRET
npm install
npm run dev            # Runs on http://localhost:5000
```

### 3. Frontend (`client/`)
```bash
cd client
cp .env.example .env   # Fill in VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev            # Runs on http://localhost:5173
```

## Documentation
See [`PROJECT_PRESENTATION_GUIDE.md`](PROJECT_PRESENTATION_GUIDE.md) for the complete architecture breakdown, Mermaid workflow diagrams, presentation deck outline, live demo script, and viva Q&A.
