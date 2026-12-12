# Sushriq — Patient Health Passport & Hospital Access Control

**Sushriq** is a full-stack healthcare platform connecting outpatient department (OPD) workflows, procedure price transparency, live doctor video consultations, medicine price comparisons, blood bank & donor coordination, and local/intercity ambulance dispatch across devices.

---

## Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS v4 | Single-page application with liquid-glass UI (`GlassSurface`, `SpecularButton`, `GlideSelect`, `CodeSlots`, `FolderFloat`, `BotAvatar`, GSAP SVG animations) |
| **Internationalization** | `i18next` + `react-i18next` | Instant multilingual support for **English**, **Telugu (తెలుగు)**, and **Hindi (हिन्दी)** with browser detection & `localStorage` persistence |
| **Real-Time & Cloud DB** | Firebase Authentication + Cloud Firestore (`firestore.rules`) | Multi-device real-time sync for doctors, tele-consultations, WebRTC signaling, blood bank, ambulance dispatch, and clinical records |
| **Local Backend** | Node.js / Express + SQLite (`better-sqlite3`) + WebSocket | Local API server, role guards, OPD queue, statutory catalogs, AI proxy, and `test:smoke` suite |
| **Video & Audio** | WebRTC (DTLS-SRTP) | End-to-end encrypted in-browser doctor-patient video calling with in-call chat and digital e-prescriptions |
| **File Storage** | Cloudinary | Direct browser upload & delivery for lab reports, imaging, and prescription PDFs |
| **Private AI Assistant** | Sushriq AI (Ephemeral In-Memory Chat) | One-time private chat (cleared on close/reload) scoped strictly to the authenticated user's permitted records |

---

## Core Healthcare Modules

1. **Procedure Price Transparency (`/pricing-transparency`)**
   - Standardized surgical package estimates calibrated across Government, Charitable Trust, NABH Multi-Specialty, and Corporate Tertiary tiers.
   - Interactive line-item bill auditor checking statutory consumable limits.
2. **Live Consulting (`/live-consulting`)**
   - Real-time specialist directory filterable by city and specialty showing live Online/Offline status and doctor-configured consultation fees.
   - Clinical consent gate, end-to-end encrypted WebRTC consultation room, in-call chat, e-prescription issuance (call remains open until End Call / Force Quit), and call history stored in both patient and doctor profiles.
3. **Prescription Medicine Prices (`/pharmacy-comparison`)**
   - Side-by-side price comparison across retail pharmacies and Jan Aushadhi generic equivalents with automated 24-hour AI price refresh.
4. **Blood Bank & Donor Network (`/blood-bank`)**
   - City and blood-group search across licensed blood banks, direct emergency blood requests to opted-in Sushriq donors when banks are unavailable, and donor opt-in registration.
5. **Ambulance Services (`/ambulance-services`)**
   - Location-based local and long-distance intercity ambulance dispatch (including private critical-care/ICU fleets) with GPS pickup detection and provider contact requests.
   - *(Available to Patient, Doctor, Receptionist, Hospital Admin, and Ambulance Provider; blocked for Main Admin.)*

---

## Role-Based Portals (`/login`, `/profile`, `/403`, `*` 404)

- **Patient (`/patient`)**: Digital OPD check-in pass, longitudinal health records timeline, uploaded reports & e-prescriptions, call history, and private AI record assistant.
- **Doctor (`/doctor`)**: Live OPD queue, patient clinical history & allergy viewer, online/offline availability toggle, live consulting fee editor, waiting-room video calls, and e-prescription issuance.
- **Receptionist (`/reception`)**: Patient verification, OP token generation (`OP-YYYY-XXXX`), vitals intake, active OPD queue management, and document uploads.
- **Hospital Admin (`/admin/hospital`)**: Facility staff roster, doctor/receptionist provisioning (auto-synced to Live Consulting), and queue statistics.
- **Ambulance Provider (`/ambulance-provider`)**: Fleet management (Cardiac ICU, ALS, BLS), base city configuration, and dispatch requests.
- **Main Admin (`/admin/main`)**: Multi-hospital registry, full user management (search, role filter, create, edit, activate/deactivate, credential reset, delete with self-protection), and audit log.

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Run both Express backend and Vite frontend concurrently
npm run dev

# Or run frontend dev server only
npm run client:dev

# Seed local SQLite database
npm run seed

# Production build
npm run build

# Run full-stack smoke test suite (28 tests)
npm run test:smoke

# Deploy Firestore security rules
firebase deploy --only firestore:rules --project sushriq
```

### Environment Variables
- `GEMINI_API_KEY` / `VITE_GEMINI_API_KEY` — Enables Sushriq AI medical record analysis & medicine price updates.
- `VITE_CLOUDINARY_CLOUD_NAME` / `VITE_CLOUDINARY_UPLOAD_PRESET` — Cloudinary storage configuration.
- `VITE_FIREBASE_*` — Firebase project configuration.
- `VITE_TURN_URL` / `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL` — Optional TURN server credentials for WebRTC across strict NATs.

---

Built by **Team Yodha** • Powered by **[JAI VERSE](https://www.instagram.com/_jai_verse)**
