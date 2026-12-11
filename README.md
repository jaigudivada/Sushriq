# Sushriq — Patient Health Passport & Hospital Access Control

**Sushriq** is a web-native healthcare platform connecting outpatient department (OPD) workflows, transparent surgical pricing, regional specialist tele-consultations, emergency health passports, and retail medicine price comparisons across devices.

---

## Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS v4 | Fast, responsive single-page application deployed on Vercel (`vercel.json`) |
| **Authentication** | Firebase Authentication | Staff email/password login, real password-reset emails, and role session sync |
| **Database** | Cloud Firestore (`firestore.rules`) | Multi-device real-time storage for patients, OPD queue, prescriptions, clinical records, hospitals, and staff |
| **File Storage** | Cloudinary | Direct browser upload & delivery for lab reports, imaging, and prescription PDFs |
| **Private Assistant** | Ephemeral In-Memory AI Chat | One-time private chat (cleared on tab/browser close) for site navigation and medical record analysis |

---

## Core Healthcare Modules

1. **Procedure Price Transparency (`/pricing-transparency`)**
   - Standardized surgical package estimates calibrated across Government, Charitable Trust, NABH Multi-Specialty, and Corporate Tertiary tiers.
   - Interactive line-item bill auditor checking statutory consumable limits.
2. **Tier-2/3 Specialist Tele-Clinic (`/tele-specialists`)**
   - Specialist directory filterable by city and specialty with in-browser WebRTC consultation room, clinical consent gate, and digital e-prescriptions.
3. **Emergency Health Passport (`/emergency-passport`)**
   - Fast lookup by OP Number, ABHA ID, or phone number surfacing critical drug allergies, implanted devices, active medications, and HL7 FHIR R4 JSON export.
4. **Prescription Medicine Prices (`/pharmacy-comparison`)**
   - Side-by-side price comparison across retail pharmacies and Jan Aushadhi generic equivalents.

---

## Role-Based Hospital Portals

- **Patient (`/patient`)**: Digital OPD check-in pass, longitudinal clinical timeline, uploaded report viewer, and private AI record assistant.
- **Receptionist (`/reception`)**: Patient verification, OP token generation, vitals intake, active OPD queue management, and Cloudinary document uploads.
- **Doctor (`/doctor`)**: Live OPD queue, patient clinical history & allergy viewer, tele-consultation room, and digital e-prescription issuance.
- **Hospital Admin (`/admin/hospital`)**: Facility staff roster, doctor/receptionist provisioning, and queue statistics.
- **Main Admin (`/admin/main`)**: Multi-hospital registry and administrator management.

---

## Security & Privacy

- **Firestore Security Rules ([`firestore.rules`](file:///c:/Users/gudiv/Desktop/Sushriq/firestore.rules))**: Requires `request.auth != null`, validates required fields on writes, and blocks client modification or deletion of clinical records and prescriptions.
- **Parameterized Queries & ID Sanitization ([`firestoreDb.ts`](file:///c:/Users/gudiv/Desktop/Sushriq/src/lib/firestoreDb.ts))**: Structured Firestore `where(...)` queries with document ID sanitization.
- **One-Time Private Assistant**: Chat messages live only in React memory and are never persisted to `localStorage`, `sessionStorage`, or Firestore.

---

## Local Development & Deployment

```bash
# Install dependencies
npm install

# Start frontend dev server
npm run client:dev

# Production build
npm run build

# Deploy Firestore security rules
firebase deploy --only firestore:rules --project sushriq
```

### Environment Variables (Optional Overrides)
- `VITE_GEMINI_API_KEY` or `VITE_GROQ_API_KEY` — Enables LLM medical record analysis in the Sushriq Assistant.
- `VITE_CLOUDINARY_CLOUD_NAME` / `VITE_CLOUDINARY_UPLOAD_PRESET` — Cloudinary storage configuration.
- `VITE_FIREBASE_*` — Firebase project configuration.

---

Built by **Team Yodha** • Powered by **[JAI VERSE](https://www.instagram.com/_jai_verse)**
