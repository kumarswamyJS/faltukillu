# Intelligent Civic Complaint Intelligence & Prioritization System (Davangere)
### Technical Architecture, Workflow & Viva Presentation Guide

---

## 1. Executive Summary & Problem-to-Solution Mapping

### The Problem with Traditional Civic Portals
Traditional municipal grievance portals operate on a **manual, first-come-first-served (FIFO)** queue:
1. **Unstructured Submissions:** Citizens submit free-text complaints with no standardized severity or department routing, forcing municipal staff to manually read and triage every ticket.
2. **Duplicate Ticket Floods:** When 15 citizens report the same pothole on MG Road, 15 separate tickets are created—inflating backlogs and wasting field crew time.
3. **No Urgency Prioritization:** A minor cosmetic complaint submitted at 9:00 AM is often queued ahead of a critical broken drain near a hospital submitted at 10:00 AM.
4. **Opaque Tracking:** Citizens rarely receive real-time updates or clear resolution estimates.

### Our Solution
The **Intelligent Civic Complaint Intelligence & Prioritization System** (built for **Davangere Municipal Corporation**) replaces manual triage with an **AI-driven, geospatial-aware civic intelligence pipeline**:
- **Multimodal AI Triage:** Uses Google Gemini (`@google/genai`) to analyze the uploaded photo + text description together, rejecting spam/non-civic uploads and extracting structured category, severity (`1–10`), department, location sensitivity, and a 1-sentence summary.
- **Hybrid Geospatial + Semantic Deduplication:** Automatically detects open complaints of the same category within **100 meters** (Haversine formula) and uses Gemini to confirm if they describe the same physical problem—merging duplicates into a single **Master Complaint Cluster** and boosting its priority.
- **Deterministic Priority & Escalation Engine:** Ranks every cluster using severity, location sensitivity, community report count, and pending days so critical hazards surface to the top automatically.
- **Dual-Role Portals:**
  - **Citizen Portal:** Google OAuth sign-in, client-side image compression, interactive Leaflet pin/GPS picker, live AI classification card, vertical status stepper, city analytics, and notifications.
  - **Official Command Center:** Ranked priority queue, hotspot heat-glow map, Chart.js analytics, department workload views, CSV export, and one-click status/department resolution with citizen notification fan-out.

---

## 2. End-to-End System Workflow (Step-by-Step Lifecycle)

### A. Citizen Submission & AI Triage Pipeline
1. **Google OAuth Sign-In (`client/src/context/AuthContext.jsx`):** Citizen clicks **Sign in with Google** via Supabase Auth (`supabase.auth.signInWithOAuth({ provider: 'google' })`). No email/password signup exists for citizens.
2. **Photo Compression & Geolocation (`client/src/pages/citizen/CitizenReportPage.jsx`, `client/src/lib/imageCompression.js`):**
   - Uploaded photo is resized client-side via HTML5 Canvas (`maxDimension = 1280px`, JPEG quality `0.78`) to reduce bandwidth and latency.
   - Citizen enters area/landmark and description, and places a pin on the Leaflet/OpenStreetMap map (or clicks **Use My GPS**).
3. **Upload & API Request (`server/src/routes/complaints.js` -> `POST /api/complaints`):**
   - Express verifies the Citizen Supabase Bearer JWT (`requireCitizen` in `server/src/middleware/auth.js`).
   - Multer (`memoryStorage`, max 8 MB) receives the image buffer and uploads it to the **Supabase Storage** `complaint-photos` bucket.
4. **Multimodal Gemini Validation & Classification (`server/src/services/gemini.js` -> `analyzeComplaint`):**
   - Sends image + description + area to Gemini with a strict JSON `responseSchema`.
   - If `is_valid_civic_issue === false` (e.g., selfie, meme, unrelated photo), Express returns HTTP `400` with `rejection_reason` and aborts ticket creation.
5. **Geospatial + Semantic Deduplication (`server/src/utils/priority.js` + `server/src/services/gemini.js`):**
   - Queries non-resolved `complaint_clusters` matching the same `category`.
   - Filters candidates within **100 meters** using `calculateHaversineMeters(lat1, lon1, lat2, lon2)`.
   - If nearby candidates exist, `verifyDuplicateIssue` checks if the new report describes the exact same physical issue.
   - **If Duplicate:** Links new `citizen_reports` row to existing `cluster_id`, increments `report_count`, upgrades `severity_score` if higher, recalculates `priority_score` and `urgency_tier`, logs `"Duplicate report merged"` in `cluster_status_history`, and returns `is_duplicate_merged: true`.
   - **If New Issue:** Generates a unique `DVYYYYXXXXXX` ticket code, calculates initial `priority_score`, inserts into `complaint_clusters`, `citizen_reports`, `cluster_status_history` (`Submitted`), and `notifications`.

```mermaid
flowchart TD
    A[Citizen Signs In via Google OAuth] --> B[Upload Photo + Description + Map Pin/GPS]
    B --> C[Client-Side Canvas Compression 1280px JPEG]
    C --> D[POST /api/complaints + Supabase Bearer JWT]
    D --> E[Upload Photo to Supabase Storage: complaint-photos]
    E --> F[Gemini Multimodal Triage: responseSchema JSON]
    F --> G{is_valid_civic_issue?}
    G -- No --> H[Reject HTTP 400 + Show Reason]
    G -- Yes --> I[Query Open Same-Category Clusters]
    I --> J[Filter Within 100m via Haversine]
    J --> K{Nearby Candidates?}
    K -- Yes --> L[Gemini Semantic Duplicate Check]
    K -- No --> N[Create New Master Cluster + Ticket Code]
    L --> M{is_duplicate?}
    M -- Yes --> O[Merge into Existing Cluster: report_count + 1]
    M -- No --> N
    O --> P[Recalculate Priority Score & Urgency Tier]
    N --> P
    P --> Q[Save Report, History & Citizen Notification]
```

### B. Official Command & Resolution Loop
1. **Official Authentication (`POST /api/auth/official-login`):** Official (`faltuskiller`) logs in via Express, which verifies credentials against environment variables and issues a 24-hour signed JWT (`JWT_SECRET`).
2. **Ranked Command Dashboard (`GET /api/dashboard/admin-summary` & `GET /api/complaints`):** Express dynamically computes `pending_days` for open clusters so aging issues escalate automatically, returning clusters sorted by `priority_score DESC`.
3. **Status & Department Update (`PATCH /api/complaints/:id/status`):**
   - Official opens `ComplaintDetailModal` (`client/src/components/ComplaintDetailModal.jsx`), views all grouped citizen photos/reports, and updates `status` (`Submitted` -> `Under Review` -> `In Progress` -> `Resolved`), `department`, `estimated_resolution_days`, and `note`.
   - Express updates `complaint_clusters` (setting `resolved_at` when `Resolved`), appends to `cluster_status_history`, and **fans out notifications** to every distinct `user_id` in `citizen_reports` linked to that cluster.

```mermaid
flowchart LR
    A[Official Login: Express JWT] --> B[Admin Dashboard: KPIs, Hotspot Map, Trends]
    B --> C[Inspect Cluster in ComplaintDetailModal]
    C --> D[View All Grouped Citizen Reports & Photos]
    D --> E[PATCH /api/complaints/:id/status]
    E --> F[Update complaint_clusters + resolved_at]
    F --> G[Insert cluster_status_history]
    G --> H[Fan-Out Notifications to All Linked Citizens]
    H --> I[Citizen Stepper & Bell Badge Update Live]
```

---

## 3. AI Agents & Intelligence Modules Used (Exact Code Breakdown)

### Agent 1 — Multimodal Civic Triage & Validation Agent (`server/src/services/gemini.js`)
- **SDK & Models:** Uses `@google/genai` (`GoogleGenAI`) with primary model `gemini-3.5-flash-lite` (configurable via `GEMINI_MODEL`).
- **Multi-Model Fallback Chain (`generateWithFallback` in `server/src/services/gemini.js` & `server/src/config/env.js`):**
  - Ordered deduplicated chain: `['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite']` (overridable via `GEMINI_FALLBACK_MODELS`).
  - **404 / `NOT_FOUND`:** Immediately skips to the next model in the chain.
  - **503 / 429 / `UNAVAILABLE` / `RESOURCE_EXHAUSTED` / Network Timeout:** Waits `600ms` backoff, logs the transient error, and tries the next backup model.
  - Returns `model_used` in the result for full observability.
- **Strict `responseSchema` Enforcement:** Forces structured JSON output (`responseMimeType: 'application/json'`, `temperature: 0.2`) extracting:
  - `category`: `Roads / Pothole`, `Sanitation / Garbage`, `Water Supply / Leakage`, `Electricity / Broken Streetlight`, `Stormwater / Open Drain`, `Other`
  - `severity`: `High` | `Medium` | `Low`
  - `severity_score`: integer `1–10`
  - `department`: `Public Works / Roads`, `Sanitation`, `Water Supply`, `Electrical`, `Stormwater & Drainage`
  - `location_sensitivity`: e.g., `Near School/Hospital`, `Main Road`, `Residential`
  - `ai_summary`: concise 1-sentence summary
  - `is_valid_civic_issue`: boolean (+ `rejection_reason` if `false`)

### Agent 2 — Geospatial + Semantic Duplicate Clustering Agent (`server/src/utils/priority.js` + `server/src/services/gemini.js`)
Two-stage hybrid deduplication prevents both false merges and ticket spam:
- **Stage A (Geospatial Filter):** `calculateHaversineMeters(lat1, lon1, lat2, lon2)` computes exact great-circle distance ($R = 6,371,000\text{ m}$) against open clusters of the same `category`, keeping the top 5 closest candidates within **100 meters**.
- **Stage B (Semantic LLM Verification):** `verifyDuplicateIssue` sends the new description/summary and candidate cluster summaries/distances to Gemini (`temperature: 0.1`) with `duplicateCheckSchema` (`is_duplicate`, `matched_cluster_id`, `confidence`, `reason`). Only when `is_duplicate === true` and `matched_cluster_id` matches a candidate is the report merged.

### Agent 3 — Deterministic Priority & Dynamic Escalation Engine (`server/src/utils/priority.js`)
- **Formula (`calculatePriorityScore`):**
  $$\text{Priority Score} = (\text{severity\_score} \times 10) + \text{sensitivity\_bonus} + (\text{report\_count} \times 5) + (\text{pending\_days} \times 3)$$
- **Location Sensitivity Bonus (`getSensitivityBonus`):**
  - `Near School / Hospital / Clinic / College`: **+15**
  - `Main Road / Highway / Market / Commercial / Junction`: **+10**
  - `Residential`: **+5**
  - Default: **0**
- **Urgency Tiers & Default SLA:**
  - **High** (`Priority Score >= 75`) -> Estimated Resolution: **2 Days**
  - **Medium** (`40–74`) -> Estimated Resolution: **4 Days**
  - **Low** (`< 40`) -> Estimated Resolution: **7 Days**
- **Live Pending-Days Escalation (`withEffectivePriority`):** On read (`GET /api/complaints`, `GET /api/complaints/:id`, `GET /api/dashboard/admin-summary`), open clusters dynamically add `computePendingDays(created_at) * 3` so unresolved issues automatically climb in priority over time.

---

## 4. Complete Tech Stack & Cloud Deployment Architecture

| Layer | Technologies Used | Purpose in Project |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 7, Tailwind CSS 3, React Router v6, Lucide Icons | Fast SPA with role-based routing (`/citizen/*` & `/admin/*`) and Davangere civic theme |
| **Maps & Charts** | `leaflet`, `react-leaflet`, `chart.js`, `react-chartjs-2` | Interactive pin/hotspot maps (Street/Light/Satellite layers) & Doughnut/Line/Bar analytics |
| **Backend** | Node.js (ESM), Express 4, Helmet, Morgan, CORS, Multer, JWT | Single unified REST API, file upload handling, auth verification, and AI orchestration |
| **AI Engine** | `@google/genai` (`gemini-3.5-flash-lite` + fallback chain) | Multimodal image+text classification & semantic duplicate verification |
| **Database, Auth & Storage** | Supabase (PostgreSQL, Supabase Auth Google OAuth, Storage `complaint-photos`) | Relational cluster/report/history/notification storage, citizen OAuth, and photo CDN |
| **Cloud Hosting** | **Vercel** (Frontend) + **Render** (Backend) — 100% Free Tier | `client/vercel.json` SPA rewrites; Render cold-start banner + automatic `/health` retry |

---

## 5. Database Schema & REST API Reference

### PostgreSQL Tables (`server/supabase/schema.sql`)
1. `complaint_clusters`: Master tickets (`id`, `ticket_code`, `category`, `department`, `ai_summary`, `severity`, `severity_score`, `location_sensitivity`, `sensitivity_bonus`, `priority_score`, `urgency_tier`, `status`, `latitude`, `longitude`, `area_name`, `report_count`, `estimated_resolution_days`, `created_at`, `updated_at`, `resolved_at`).
2. `citizen_reports`: Individual submissions linked via `cluster_id` (`id`, `cluster_id`, `user_id`, `user_email`, `user_name`, `description`, `photo_url`, `latitude`, `longitude`, `created_at`).
3. `cluster_status_history`: Audit trail (`id`, `cluster_id`, `status`, `note`, `changed_by`, `created_at`).
4. `notifications`: Citizen alerts (`id`, `user_id`, `cluster_id`, `message`, `is_read`, `created_at`).

### Key REST API Endpoints (`server/src/routes/`)
| Method & Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /health` | Public | Render health check & client cold-start wake-up probe |
| `POST /api/auth/official-login` | Public | Validates `OFFICIAL_ID` & `OFFICIAL_PASSWORD`, issues 24h JWT |
| `GET /api/auth/me` | Any Auth | Returns active Citizen or Official profile |
| `POST /api/complaints` | Citizen | Uploads photo, runs Gemini triage + 100m duplicate merge, saves cluster |
| `GET /api/complaints` | Any Auth | Lists clusters with filters, sorted by effective `priority_score DESC` |
| `GET /api/complaints/my` | Citizen | Lists logged-in citizen's reports + cluster status history |
| `GET /api/complaints/:id` | Any Auth | Full cluster detail, grouped citizen reports/photos, and status timeline |
| `PATCH /api/complaints/:id/status` | Official | Updates status/department/ETA, logs history, fans out citizen notifications |
| `GET /api/dashboard/citizen-summary` | Citizen | Active stepper, city category breakdown, recent updates, unread count |
| `GET /api/dashboard/admin-summary` | Official | KPIs, deltas, sparklines, monthly trend, top hotspots, activities, workload |
| `GET /api/notifications` & `PATCH /read-all` | Citizen | Notification feed and mark-all-read |

---

## 6. Slide-by-Slide Presentation Deck Outline & Live Demo Script

### 10-Slide Deck Outline
1. **Title Slide:** *Intelligent Civic Complaint Intelligence & Prioritization System (Davangere)* — Team, Stack, & Tagline.
2. **Problem Statement:** Why FIFO municipal portals fail (manual triage, duplicate ticket floods, unprioritized hazards).
3. **Proposed Solution & Objectives:** Multimodal AI triage, 100m geospatial + semantic clustering, deterministic priority ranking.
4. **System Architecture:** React/Vite (Vercel) -> Express/Node (Render) -> Gemini AI + Supabase (PostgreSQL, Storage, OAuth).
5. **AI & Intelligence Pipeline:** Agent 1 (Multimodal Triage + Fallback Chain), Agent 2 (Haversine + Semantic Deduplication), Agent 3 (Priority Formula).
6. **Database Schema & Security:** 4 normalized PostgreSQL tables + strict dual auth (Google OAuth for citizens, signed JWT for officials).
7. **Citizen Portal Walkthrough:** Google OAuth, image compression, Leaflet pin/GPS, live AI classification card, vertical status stepper.
8. **Official Command Center Walkthrough:** KPI sparklines, hotspot heat-glow map, Chart.js trends, grouped report inspection, notification fan-out.
9. **Resilience & Production Engineering:** Client-side compression, Render cold-start auto-retry, multi-model Gemini `503`/`429` fallback chain.
10. **Future Scope & Conclusion:** Multilingual Kannada/English voice reporting, automated SLA escalation alerts, and municipal ERP integration.

### 5-Minute Live Demo Script
1. **Login Screen (0:00–0:45):** Show the dual-portal login (`Citizen Portal` with Google OAuth only vs `Official Login`). Sign in as Citizen.
2. **Citizen Submission & AI Triage (0:45–2:00):** Open `/citizen/report`, upload a pothole/garbage photo, click **Use My GPS** or pin MG Road, submit, and highlight the live **Gemini AI Classification Result** card (`Category`, `Severity`, `Department`, `Priority Score`).
3. **Duplicate Merging Demo (2:00–2:45):** Submit a second report within 100m for the same issue; show the **"Linked to Existing Active Issue"** banner and incremented `report_count` + boosted `priority_score`.
4. **Official Command & Resolution (2:45–4:15):** Log in as Official (`faltuskiller`), show the KPIs, **Hotspot Map**, and **Complaints Trend** on `/admin/dashboard`. Click the cluster, inspect grouped citizen photos, change status to `In Progress` or `Resolved`, and click **Save & Notify Citizens**.
5. **Citizen Real-Time Sync (4:15–5:00):** Switch back to Citizen view (`/citizen/dashboard` and `/citizen/notifications`) to show the updated vertical progress stepper and notification bell alert.

---

## 7. Top 10 Expected Viva / Evaluator Questions & Crisp Answers

1. **Why did you choose Node.js + Express instead of Python/Flask for the AI backend?**
   - Using a single JavaScript/ESM stack across `client/` and `server/` simplifies deployment on free-tier Render/Vercel, allows direct integration with the official `@google/genai` SDK and `@supabase/supabase-js`, and handles concurrent I/O (image uploads, Supabase queries, Gemini calls) cleanly without managing a separate Python microservice.
2. **How do you prevent LLM hallucinations or malformed JSON from breaking the backend?**
   - We enforce Gemini's native `responseMimeType: 'application/json'` with a strict `responseSchema` (`Type.OBJECT` with explicit `enum` values for `category`, `severity`, and `department`, and integer bounds for `severity_score`), ensuring deterministic, parseable JSON every time.
3. **What happens if a user uploads a selfie, meme, or non-civic photo?**
   - Our triage prompt instructs Gemini to evaluate `is_valid_civic_issue`. If `false`, `POST /api/complaints` immediately rejects the request with HTTP `400` and returns `rejection_reason` without creating a database cluster.
4. **How do you handle Gemini API `503` demand spikes or `429` rate limits in production?**
   - `generateWithFallback` in `server/src/services/gemini.js` iterates through an ordered multi-model fallback chain (`gemini-3.5-flash-lite` -> `gemini-3.8-flash` -> `gemini-4-hydrogen` -> `gemini-3.1-flash-lite`). On `503`/`429`/timeout, it waits `600ms` and retries the next model; on `404`, it skips immediately.
5. **Why use a two-stage (Haversine + Gemini) duplicate check instead of just GPS distance or just AI?**
   - Pure GPS distance would wrongly merge a streetlight issue and a pothole on the same corner, while running Gemini against every open ticket in the city would be slow and costly. Filtering first by `category` and **100-meter Haversine radius** narrows candidates to at most 5 nearby tickets before Gemini confirms semantic equivalence.
6. **Explain your Priority Score formula. Can an older low-severity complaint ever rise in priority?**
   - Yes. Our formula is `(severity_score * 10) + sensitivity_bonus + (report_count * 5) + (pending_days * 3)`. Both `report_count` (community demand) and `pending_days` (time-decay escalation computed live via `withEffectivePriority`) push aging unresolved issues upward.
7. **How is security and role separation enforced between Citizens and Officials?**
   - Citizens authenticate exclusively via **Supabase Google OAuth** (`requireCitizen` verifies the Supabase Bearer JWT). Officials authenticate via `POST /api/auth/official-login`, which issues a separate `JWT_SECRET`-signed token (`role: 'official'`) verified by `requireOfficial`. Citizen tokens cannot access `/admin/*` or `PATCH /api/complaints/:id/status`.
8. **Why compress images on the client before uploading?**
   - Smartphone photos are often 4–10 MB. Client-side Canvas compression (`compressImageFile` to max `1280px` JPEG) shrinks uploads to ~150–300 KB, saving Supabase Storage free-tier quota and speeding up Gemini multimodal inference.
9. **How does a single status update by an Official notify multiple citizens?**
   - When `PATCH /api/complaints/:id/status` runs, Express queries all distinct `user_id`s from `citizen_reports` linked to that `cluster_id` and batch-inserts personalized notification rows for every citizen in the cluster.
10. **How does the app handle Render free-tier cold starts?**
    - `client/src/lib/api.js` monitors request latency; if a call takes >2.5 seconds, `ShellLayout.jsx` displays a non-blocking `"Waking up the Davangere AI Backend on Render..."` banner and polls `/health` every 3.5 seconds until the server is awake.
