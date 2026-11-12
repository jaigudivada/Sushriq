# Sushriq: Unified Healthcare Operating System & Tele-Clinic Platform

**Sushriq** is a modern, high-performance, and **100% fully self-contained** healthcare platform engineered to eliminate critical systemic failures across patient advocacy, clinical record fragmentation, hospital administration, and regional specialist access.

Sushriq unifies outpatient department (OPD) queueing, transactional OP number generation, cross-hospital emergency health passports, statutory surgical procedure pricing, retail pharmacy price transparency, and real-time WebRTC tele-consultations with live patient consent and digital e-prescriptions.

> [!IMPORTANT]
> **Zero Cloud Dependencies — 100% Local Execution**:
> Sushriq runs completely on `localhost` with **no Firebase, no cloud databases, no external API keys, and no remote CDNs**. 
> All data is persisted in a local SQLite database (`better-sqlite3`) in Write-Ahead Logging (WAL) mode, and real-time signaling runs over an embedded WebSocket server.

---

## Table of Contents

1. [Executive Summary & Problem Statement](#1-executive-summary--problem-statement)
2. [The Four Core Healthcare Pillars](#2-the-four-core-healthcare-pillars)
3. [Hospital Operations & Outpatient Workflow](#3-hospital-operations--outpatient-workflow)
4. [System Architecture & Data Flow](#4-system-architecture--data-flow)
5. [Database Schema (SQLite)](#5-database-schema-sqlite)
6. [API & WebSocket Specification](#6-api--websocket-specification)
7. [Role-Based Access Control (RBAC)](#7-role-based-access-control-rbac)
8. [Quick Start & Setup Instructions](#8-quick-start--setup-instructions)
9. [Pre-Seeded Demo Credentials](#9-pre-seeded-demo-credentials)
10. [Step-by-Step Feature Walkthroughs](#10-step-by-step-feature-walkthroughs)
11. [Project Directory Structure](#11-project-directory-structure)
12. [Verification, Smoke Tests & Build Status](#12-verification-smoke-tests--build-status)

---

## 1. Executive Summary & Problem Statement

Healthcare ecosystems across regional and urban centers suffer from deep operational fragmentation. Patients face opaque surgery bills, multi-week delays to consult super-specialists, dangerous blindspots during hospital transfers, and arbitrary retail medicine prices.

### The Four Core Crises Solved by Sushriq

```
  ┌────────────────────────────────────────────────────────────────────────┐
  │                    THE SUSHRIQ UNIFIED HEALTHCARE ENGINE               │
  └────────────────────────────────────────────────────────────────────────┘
          │                   │                   │                   │
  ┌───────▼────────┐  ┌───────▼────────┐  ┌───────▼────────┐  ┌───────▼────────┐
  │   PILLAR 1     │  │   PILLAR 2     │  │   PILLAR 3     │  │   PILLAR 4     │
  │   Procedure    │  │   Regional     │  │   Emergency    │  │   Medicine     │
  │    Pricing     │  │  Tele-Clinic   │  │    Passport    │  │   Directory    │
  │  Transparency  │  │   (WebRTC)     │  │  (FHIR R4/ABHA)│  │ (Retail Equity)│
  └────────────────┘  └────────────────┘  └────────────────┘  └────────────────┘
```

1. **Hospital Price Gouging & Opaque Procedure Pricing**:
   Patients admitted for routine surgeries receive inflated bills with hidden line items for consumables and room markups. Sushriq introduces statutory package benchmarks, hospital tier multipliers, and an interactive bill item auditor.
2. **Super-Specialist Access Deficit in Tier 2/3 Cities**:
   Regional patients (Patna, Varanasi, Hubli, Salem, Guntur, etc.) face 3 to 4-week wait times or costly travel to metros for consultations in cardiology, neurology, and oncology. Sushriq provides same-day (under 45 minutes) WebRTC tele-consultations with live clinical consent and e-prescriptions.
3. **Fragmented Health Records & Emergency Interoperability Failure**:
   During emergency hospital transfers, ER physicians lack access to prior medication regimens, surgical implants, and lethal drug allergies. Sushriq delivers an instant Emergency Health Passport accessible via ABHA ID, mobile number, or OP token with HL7 FHIR R4 JSON export.
4. **Pharmacy Medicine Price Disparities**:
   Identical molecules with identical bioequivalence vary by 30% to 50% across pharmacy chains. Sushriq features a transparent price directory comparing major chains (Apollo, Tata 1mg, MedPlus, Netmeds, Jan Aushadhi) with generic equivalents saving 70% to 90%.

---

## 2. The Four Core Healthcare Pillars

### Pillar 1: Transparent Procedure Pricing (`/pricing-transparency`)
- **Standardized Surgical Packages**: Full breakdowns across Surgeon Fees, Anesthesia, OT Charges, Post-Op Care, Diagnostics, and Statutory Consumables.
- **Hospital Tier Multipliers**: Benchmark calibration across Corporate Tertiary, NABH Multi-specialty, Charitable Trusts, and Government Medical Colleges.
- **Statutory Anti-Gouging Caps**: Enforces National Pharmaceutical Pricing Authority (NPPA) ceilings on coronary stents, orthopedic implants, and consumable limits.
- **Interactive Bill Item Price Auditor**: Patients can enter individual billed charges (e.g., IV Cannula, OT Gown, Surgeon Consultation) to instantly detect overcharges or statutory violations.
- **Upfront Price Estimate Certificate**: Generates a verifiable estimate certificate prior to hospital admission.

### Pillar 2: Tier-2/3 Super-Specialist Tele-Clinic (`/tele-specialists`)
- **Direct Metro-to-Regional Connection**: Patients connect with board-certified specialists from premier medical networks without inter-city travel.
- **Live Presence Detection**: WebSocket-backed online/offline and availability status for each attending physician.
- **Time-Limited Clinical Consent**: A transparent 2-hour clinical consent disclosure must be granted by the patient before the call is routed.
- **Fully Local WebRTC Consultation Room**:
  - Two-way encrypted video and audio feed via `RTCPeerConnection` (works seamlessly on `localhost` without external STUN).
  - Media controls for microphone mute and camera disable with real media track toggling.
  - In-call clinical chat synchronized in real-time over WebSockets and persisted to SQLite.
  - Real-time patient vital sign and clinical allergy summary panel for the attending physician.
  - Keyboard accessible modal with `Escape` confirmation prompt and body scroll locking.
  - Post-consultation digital e-Prescription generator (`RX-YYYY-XXXX`) that commits directly to the patient's longitudinal record.

### Pillar 3: Emergency Health Passport (`/emergency-passport`)
- **Instant Emergency Lookup**: Accessible in under 2 seconds by ABHA Universal Health ID, mobile number, or OP token.
- **High-Visibility Red Alert Banner**: Highlights critical drug allergies (e.g., Penicillin anaphylaxis, NSAID bronchospasm) and implanted medical devices.
- **Longitudinal Cross-Hospital History**: Aggregates prior admissions, diagnoses, and vital logs across all participating network hospitals.
- **Active Drug Regimen & Interaction Alerts**: Displays current medications to prevent lethal contraindications in emergency rooms.
- **HL7 FHIR R4 JSON Export**: Instant one-click export of standardized healthcare bundles for interoperability with national health exchanges.

### Pillar 4: Retail Medicine Price Directory (`/pharmacy-comparison`)
- **Multi-Pharmacy Price Comparison**: Live side-by-side comparison across Apollo Pharmacy, Tata 1mg, MedPlus, Netmeds, and PM Jan Aushadhi.
- **Bioequivalent Generic Matching**: Automatically identifies generic alternatives with identical active chemical molecules, dosages, and administration routes.
- **Cost Savings Breakdown**: Demonstrates 70% to 91% cost reductions for chronic conditions (diabetes, hypertension, cardiac care).

---

## 3. Hospital Operations & Outpatient Workflow

In addition to the public health solutions, Sushriq powers day-to-day inpatient and outpatient hospital workflows:

### Front Desk Reception (`/reception`)
- **Mobile Number Lookup & Verification**: Instant patient identity verification via 6-digit SMS OTP (dev mode OTP displayed directly in the UI).
- **New Patient Onboarding**: Rapid intake form capturing demographic data, blood group, emergency contacts, and known allergies.
- **Transactional OP Number Generation**: Atomic OP generation (`OP-YYYY-XXXX`) scoped to the hospital facility code.
- **Doctor Queue Assignment**: Assigns incoming patients directly to attending physician rosters.
- **Document & Vitals Intake**: Attaches clinical files (PDFs, scans, prescriptions) with recorded vital signs (BP, Pulse, Temperature, SpO2) via local disk storage (`/server/uploads/`).

### OPD Physician Consultation Desk (`/doctor`)
- **Live Assigned OPD Queue**: Real-time list of checked-in patients waiting for consultation.
- **Longitudinal Record Viewer**: Review prior medical histories, attachments, vitals, and hospital admissions.
- **Consultation Lifecycle Advancement**: Transition patient status from *Checked In* &rarr; *Consulted* &rarr; *Admitted* &rarr; *Completed*.
- **Tele-Clinic Ringing Alert**: Audio/visual incoming call dialog for remote tele-consultations.

### Hospital Administration (`/hospital-admin`) & Main System Governance (`/admin`)
- **Hospital Admin**: Manages physician rosters, receptionist staff accounts, and hospital department configurations.
- **Main Admin**: System-wide registry of all hospitals, credential management, and global audit logging.

---

## 4. System Architecture & Data Flow

```
                                  Sushriq Architecture
                                  
  ┌────────────────────────────────────────────────────────────────────────┐
  │                           React + Vite Frontend                        │
  │                    (localhost:5173 — Clean Inter UI)                   │
  │                                                                        │
  │  - Main System Admin         - Tele-Specialists Directory              │
  │  - Hospital Administrators   - Emergency Health Passport               │
  │  - Attending Doctors (OPD)   - Transparent Procedure Pricing Catalog   │
  │  - Front Desk Receptionists  - Pharmacy Price Comparison               │
  │  - Registered Patients       - WebRTC Live Tele-Clinic Modal           │
  └───────────────────▲────────────────────────────────▲───────────────────┘
                      │ (HTTP REST /api/*)             │ (WebSockets /ws)
  ┌───────────────────▼────────────────────────────────▼───────────────────┐
  │                         Node.js + Express Backend                      │
  │                              (localhost:3001)                          │
  │                                                                        │
  │  - Session Management (httpOnly cookies & hex session store)           │
  │  - Native scrypt password hashing & 6-digit dev OTP generator          │
  │  - Transactional OP Number & Rx Number counters                        │
  │  - WebSocket room-based WebRTC signaling (Offer/Answer/ICE)            │
  │  - Live in-call clinical chat & audit logging                          │
  │  - Local multipart file uploads (/server/uploads/)                     │
  └───────────────────────────────────▲────────────────────────────────────┘
                                      │
  ┌───────────────────────────────────▼────────────────────────────────────┐
  │                     SQLite Database (better-sqlite3)                   │
  │                           server/data/sushriq.db                       │
  │                                                                        │
  │  15 Relational Tables: users, hospitals, doctors, patients, records,   │
  │  queue_entries, consultations, messages, prescriptions, consents,      │
  │  sessions, otps, procedures, medicines, audit_logs                     │
  └────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Design Rules
1. **Zero Cloud Ingress/Egress**: No requests leave `localhost`. No cloud buckets, no third-party CDNs, and no external authentication providers.
2. **Atomic SQLite Transactions**: All OP number increments, check-in operations, and prescription creation events execute inside synchronous SQLite transactions.
3. **Session Cookie Isolation**: HTTP-only, SameSite cookies (`sushriq_session`) prevent client-side token leakage while maintaining persistent login across page refreshes.
4. **WebSocket-Relayed WebRTC**: WebRTC peer negotiation (`offer`, `answer`, `ice-candidate`) uses a local WebSocket signaling room, enabling peer video connections between multiple browser tabs.

---

## 5. Database Schema (SQLite)

The local SQLite database resides at `server/data/sushriq.db` with WAL mode enabled. It manages 15 relational tables:

| Table Name | Description | Key Columns |
| :--- | :--- | :--- |
| `users` | Primary identity table for all roles | `id`, `role`, `name`, `email`, `phone`, `password_hash`, `hospital_id`, `status` |
| `hospitals` | Network healthcare facilities | `id`, `name`, `code`, `city`, `address`, `contact_number`, `departments`, `status` |
| `doctors` | Specialized clinical profiles | `user_id`, `specialty`, `qualifications`, `hospital_affiliation`, `consult_fee`, `tele_enabled`, `is_available`, `is_online` |
| `patients` | Clinical demographic & emergency data | `user_id`, `universal_health_id`, `age`, `gender`, `blood_group`, `allergies`, `chronic_conditions`, `implanted_devices`, `emergency_contact_phone` |
| `records` | Longitudinal medical files & attachments | `id`, `patient_id`, `type`, `title`, `hospital_name`, `doctor_name`, `vitals`, `file_path`, `file_name` |
| `queue_entries` | Hospital OPD outpatient visit sessions | `id`, `op_number`, `patient_id`, `doctor_id`, `hospital_id`, `status`, `registered_at`, `checked_in_at` |
| `consultations` | Tele-clinic sessions | `id`, `patient_id`, `doctor_id`, `status`, `requested_at`, `accepted_at`, `ended_at`, `duration_seconds` |
| `consultation_messages` | In-call real-time chat messages | `id`, `consultation_id`, `sender_id`, `sender_role`, `sender_name`, `content`, `created_at` |
| `prescriptions` | Formal medical e-prescriptions | `id`, `consultation_id`, `patient_id`, `doctor_id`, `rx_number`, `diagnosis`, `medications`, `advice`, `follow_up_date` |
| `consents` | Temporary clinical access grants | `id`, `patient_id`, `doctor_id`, `consultation_id`, `scope`, `expires_at`, `revoked_at` |
| `sessions` | Server-side active login sessions | `id`, `user_id`, `role`, `created_at`, `expires_at` |
| `otps` | 6-digit mobile verification codes | `phone`, `code`, `expires_at`, `attempts` |
| `procedures` | Standardized procedure pricing catalog | `id`, `code`, `name`, `category`, `fair_benchmark_inr`, `nppa_statutory_cap_inr`, `package_breakdown` |
| `medicines` | Verified retail medicine pricing catalog | `id`, `brand_name`, `generic_molecule`, `category`, `dosage`, `pack_size`, `pharmacy_prices`, `generic_alternatives` |
| `audit_logs` | Tamper-evident administrative audit trail | `id`, `actor_id`, `actor_name`, `actor_role`, `action`, `target_resource`, `target_id`, `details`, `timestamp` |

---

## 6. API & WebSocket Specification

### REST Endpoints (`/api/*`)

#### Authentication (`/api/auth`)
- `GET /api/auth/me` &mdash; Returns current authenticated user and patient profile.
- `POST /api/auth/staff/login` &mdash; Password login for staff (sets `httpOnly` cookie).
- `POST /api/auth/otp/request` &mdash; Requests 6-digit OTP for patient phone.
- `POST /api/auth/otp/verify` &mdash; Verifies patient OTP and establishes session.
- `POST /api/auth/patient/register` &mdash; Registers a new patient with emergency details.
- `POST /api/auth/logout` &mdash; Terminates session and clears cookie.
- `POST /api/auth/password/change` &mdash; Changes account password.

#### Hospitals & Staff (`/api/hospitals`, `/api/staff`)
- `GET /api/hospitals` &mdash; Lists all network hospitals.
- `POST /api/hospitals` &mdash; Registers a new hospital facility (Main Admin only).
- `PATCH /api/hospitals/:id/status` &mdash; Toggles hospital active/inactive status.
- `DELETE /api/hospitals/:id` &mdash; Deletes a hospital facility.
- `GET /api/staff` &mdash; Lists staff filtered by `hospitalId` and `role`.
- `POST /api/staff` &mdash; Provisions a new doctor, receptionist, or hospital admin.
- `PATCH /api/staff/:id/status` &mdash; Toggles staff active/inactive status.
- `DELETE /api/staff/:id` &mdash; Removes a staff member from the roster.

#### Doctors & Queue (`/api/doctors`, `/api/queue`)
- `GET /api/doctors/directory` &mdash; Public directory of tele-specialists with presence.
- `GET /api/doctors/me` &mdash; Returns attending physician's clinical profile.
- `PATCH /api/doctors/me/availability` &mdash; Toggles doctor online/available status.
- `GET /api/doctors/me/queue` &mdash; Fetches active OPD queue assigned to the doctor.
- `GET /api/doctors/me/incoming` &mdash; Polls for incoming tele-consultation requests.
- `GET /api/queue/hospital/:hospitalId` &mdash; Retrieves live hospital queue for receptionists.
- `GET /api/queue/active` &mdash; Returns active visit pass for current authenticated patient.
- `GET /api/queue/op/:opNumber` &mdash; Resolves OPD visit by transactional OP number.
- `POST /api/queue/check-in` &mdash; Transactionally checks in patient and generates OP number.
- `PATCH /api/queue/:id/status` &mdash; Updates visit status (`checked_in`, `consulted`, `admitted`, `completed`).

#### Patients & Records (`/api/patients`, `/api/records`)
- `GET /api/patients/me` &mdash; Patient self-profile.
- `GET /api/patients/search?q=` &mdash; Receptionist lookup by name, phone, or ABHA.
- `GET /api/patients/lookup?q=` &mdash; Emergency passport lookup with allergy alerts.
- `GET /api/patients/:id/summary` &mdash; Consented clinical health summary.
- `GET /api/records/patient/:patientId` &mdash; Longitudinal clinical history and files.
- `POST /api/records/upload` &mdash; Multipart upload attaching files and vitals.
- `GET /api/records/download/:filename` &mdash; Authenticated file retrieval.

#### Tele-Clinic Consultations (`/api/consultations`)
- `POST /api/consultations/request` &mdash; Patient requests tele-consultation with consent grant.
- `GET /api/consultations/:id` &mdash; Retrieves consultation room state.
- `POST /api/consultations/:id/accept` &mdash; Doctor accepts incoming call.
- `POST /api/consultations/:id/decline` &mdash; Doctor declines incoming call.
- `POST /api/consultations/:id/end` &mdash; Concludes consultation and revokes consent.
- `GET /api/consultations/:id/messages` &mdash; Retrieves chat history.
- `POST /api/consultations/:id/messages` &mdash; Sends chat message.
- `POST /api/consultations/:id/prescription` &mdash; Issues official e-prescription (`RX-YYYY-XXXX`).

#### Transparent Catalogs (`/api/catalog`)
- `GET /api/catalog/procedures?q=&category=` &mdash; Surgical procedure pricing catalog.
- `GET /api/catalog/medicines?q=&category=` &mdash; Pharmacy comparison medicine prices.

### WebSocket Protocol (`ws://localhost:3001/ws`)

| Message Type | Direction | Payload | Description |
| :--- | :--- | :--- | :--- |
| `AUTH` | Client &rarr; Server | `{ userId, role, name }` | Authenticates socket connection |
| `PRESENCE_UPDATE` | Server &rarr; Client | `{ doctorId, isOnline, isAvailable }` | Broadcasts doctor status changes |
| `JOIN_CONSULTATION` | Client &rarr; Server | `{ consultationId }` | Joins a consultation room |
| `PEER_JOINED` | Server &rarr; Client | `{ userId, role, name }` | Notifies peer to initiate WebRTC offer |
| `SIGNAL` | Bidirectional | `{ signal: { offer, answer, candidate } }` | Relays WebRTC signaling payloads |
| `CHAT_MESSAGE` | Bidirectional | `{ content, senderId, senderName, senderRole }` | Real-time in-call chat persistence |
| `CONSULTATION_STATUS_CHANGE` | Bidirectional | `{ consultationId, status }` | Propagates call acceptance or termination |

---

## 7. Role-Based Access Control (RBAC)

The platform enforces strict role-based route guards:

| Route Path | Allowed Roles | Description |
| :--- | :--- | :--- |
| `/admin` | `main_admin` | Global hospital network registry & admin provisioning |
| `/hospital-admin` | `hospital_admin` | Hospital facility roster, staff creation & queues |
| `/doctor` | `doctor` | OPD patient consultation queue, clinical viewer & tele-desk |
| `/reception` | `receptionist`, `hospital_admin` | Mobile verification check-in, OP generation & document intake |
| `/patient` | `patient` | Personal health passport, visit tokens & prescription records |
| `/tele-specialists` | Public (Call initiation requires `patient`) | Directory of verified specialists & tele-consultation rooms |
| `/emergency-passport` | Public / ER Staff | Emergency lookup by ABHA ID, phone, or OP Number with FHIR export |
| `/pricing-transparency` | Public | Statutory procedure price benchmarks & bill item auditor |
| `/pharmacy-comparison` | Public | Retail medicine prices across neighborhood pharmacies |
| `/profile` | Authenticated (All roles) | Account details & password management |

Unauthorized access attempts are blocked with HTTP 403 Forbidden and render the clean `<ForbiddenPage />`.

---

## 8. Quick Start & Setup Instructions

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 1. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/jaigudivada/sushriq-demo.git
cd sushriq-demo
npm install --legacy-peer-deps
```

### 2. Environment Configuration
Create a local `.env` file (or use default development settings):
```bash
cp .env.example .env
```
Default `.env` contents:
```env
PORT=3001
SESSION_SECRET=sushriq_local_secret_key_2026_secure
NODE_ENV=development
```

### 3. Initialize & Seed Database
Initialize the 15-table SQLite database with pre-seeded hospitals, physicians, receptionists, patients, records, and catalogs:
```bash
npm run seed
```

### 4. Start Development Platform
Launch both the backend server and frontend client concurrently:
```bash
npm run dev
```
- **Web App**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:3001](http://localhost:3001)
- **WebSockets**: `ws://localhost:3001/ws`

### 5. Run Automated Verification Tests
Execute the end-to-end smoke test suite:
```bash
npm run test:smoke
```

---

## 9. Pre-Seeded Demo Credentials

All demo accounts are selectable via the **Demo Accounts** dropdown on the login screen:

| Role | Name | Email / Mobile | Password / Auth | Facility Scope | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Main Admin** | Super Main Admin | `admin@sushriq.demo` | `Sushriq#Admin2026!` | Global System | Facility creation & admin provisioning |
| **Hospital Admin** | Apollo Admin | `admin@apollo.demo` | `Sushriq#Apollo2026!` | Apollo Health City | Staff onboarding, rosters & queues |
| **Hospital Admin** | Fortis Admin | `admin@fortis.demo` | `Sushriq#Fortis2026!` | Fortis Healthcare | Facility governance & reception |
| **Doctor** | Dr. Vikramaditya Reddy | `dr.vikram@apollo.demo` | `Doctor#Vikram2026!` | Apollo Health City | Interventional Cardiology (Online) |
| **Doctor** | Dr. Shalini Kulkarni | `dr.shalini@apollo.demo` | `Doctor#Shalini2026!` | Apollo Health City | Pediatric Neurology (Online) |
| **Doctor** | Dr. Aniruddha Sengupta | `dr.aniruddha@fortis.demo` | `Doctor#Aniruddha2026!` | Fortis Healthcare | Medical Oncology (Online) |
| **Doctor** | Dr. Meera Nambiar | `dr.meera@fortis.demo` | `Doctor#Meera2026!` | Fortis Healthcare | Rheumatology (Starts Offline) |
| **Receptionist** | Priya Verma | `reception@apollo.demo` | `Reception#Priya2026!` | Apollo Health City | Check-ins, OP generation, vitals |
| **Receptionist** | Kavita Sharma | `reception@fortis.demo` | `Reception#Kavita2026!` | Fortis Healthcare | Check-ins & document intake |
| **Patient** | Rahul Mehra | `+91 98765 43210` | 6-Digit SMS OTP | Regional Patient | ABHA-2026-9021-4412 (Blood O+) |
| **Patient** | Sunita Sharma | `+91 98111 22334` | 6-Digit SMS OTP | Regional Patient | ABHA-2026-3312-8874 (Blood B+) |
| **Patient** | Aarav Patel | `+91 98222 33445` | 6-Digit SMS OTP | Regional Patient | ABHA-2026-5541-1190 (Blood A+) |

> [!TIP]
> **Dev Mode OTP**: During patient login or check-in, the active 6-digit verification code is printed to the terminal and automatically shown as a hint banner in the UI.

---

## 10. Step-by-Step Feature Walkthroughs

### Walkthrough 1: Real Doctor-to-Patient WebRTC Tele-Consultation (Two Tabs)

1. **Tab 1 &mdash; Doctor Setup**:
   - Open [http://localhost:5173](http://localhost:5173) in your primary browser.
   - Click **Demo Accounts** &rarr; Select **Dr. Vikramaditya Reddy**.
   - Sign in to land on the **OPD Physician Consultation Desk**.
   - Notice the green indicator confirming status as **Online & Available**.
2. **Tab 2 &mdash; Patient Setup**:
   - Open [http://localhost:5173](http://localhost:5173) in an **Incognito** or secondary browser window.
   - Click **Demo Accounts** &rarr; Select **Rahul Mehra (Patient)**.
   - Sign in using the displayed Dev OTP.
   - Navigate to **Tier-2/3 Specialists** (`/tele-specialists`).
   - Notice Dr. Vikramaditya Reddy is listed with a live **Online** badge.
   - Click **Connect video**.
   - The **Clinical Consent Dialog** opens explaining the 2-hour temporary clinical access.
   - Click **Confirm & Connect**.
3. **Tab 1 &mdash; Doctor Acceptance**:
   - An incoming call alert rings on Dr. Vikram's screen showing patient name (*Rahul Mehra*), demographics (*34 yrs • Male • O+*), and pre-authorized consent status.
   - Click **Accept & Start Video**.
4. **Active Call Interaction**:
   - Both tabs join the encrypted WebRTC room.
   - Test camera and microphone toggling via the toolbar buttons.
   - Send chat messages in the **In-call chat** tab &mdash; messages synchronize instantly via WebSockets.
5. **e-Prescription & Completion**:
   - In Tab 1 (Doctor), switch to the **Issue e-Rx** tab.
   - Enter a diagnosis (e.g., *Essential Hypertension Grade 1*), configure medications, and add lifestyle advice.
   - Click **Sign & Issue e-Prescription**.
   - The consultation ends cleanly, temporary consent is revoked, and the official prescription (`RX-YYYY-XXXX`) appears immediately on Rahul's personal health timeline in Tab 2.

### Walkthrough 2: Reception Check-In & OPD OP Number Generation

1. Log in as **Priya Verma** (`reception@apollo.demo`).
2. On the **Front Desk Reception** dashboard, enter patient mobile `+91 98765 43210` and click **Check In Patient**.
3. Enter the 6-digit verification OTP (auto-filled in dev mode).
4. Select the assigned attending doctor (e.g., *Dr. Vikramaditya Reddy &mdash; Cardiology*).
5. Click **Generate OP Number & Check In**.
6. The transactional OP pass (`OP-YYYY-XXXX`) is issued atomically.
7. Switch to the **Doctor Desk** to observe Rahul Mehra appearing in the live OPD queue.

### Walkthrough 3: Emergency Passport & FHIR R4 Export

1. Navigate to `/emergency-passport` (accessible without login).
2. Enter ABHA ID `ABHA-2026-9021-4412` or phone `+91 98765 43210` in the emergency lookup bar.
3. Review the patient's verified emergency profile:
   - High-visibility red alert: **Penicillin (CRITICAL: Anaphylaxis)**.
   - Active drug regimen & cross-hospital admissions history.
4. Click **Export FHIR JSON** to review the compliant HL7 FHIR R4 Bundle.

### Walkthrough 4: Surgical Procedure Price Auditor

1. Navigate to `/pricing-transparency`.
2. Select a procedure (e.g., *Total Knee Replacement (Unilateral)*).
3. Toggle room categories (General Ward, Twin Sharing, Deluxe Private) to see fair market adjustments.
4. In the **Bill Item Price-Gouging Auditor**, enter an item name (e.g., *Coronary Drug-Eluting Stent*) and a billed amount (e.g., *₹65,000*).
5. The auditor flags the item against statutory NPPA price caps (ceiling: *₹38,200*) with an explanation of patient rights under healthcare regulations.

---

## 11. Project Directory Structure

```
Sushriq/
├── AUDIT.md                          # Line-by-line architecture and code audit
├── FINAL_PROBLEM_STATEMENT.md        # Comprehensive healthcare problem statements
├── README.md                         # Master documentation & developer guide
├── package.json                      # Workspace configuration and dependencies
├── vite.config.js                    # Vite configuration with API & WS proxy
│
├── server/                           # 100% Local Backend
│   ├── index.ts                      # Express HTTP & WebSocket server entry
│   ├── db.ts                         # SQLite schema (15 tables in WAL mode)
│   ├── crypto.ts                     # Scrypt hashing, hex tokens & OTP generator
│   ├── ws.ts                         # WebSocket presence & WebRTC signaling server
│   ├── seed.ts                       # Idempotent database population script
│   ├── data/                         # SQLite database file (sushriq.db)
│   ├── uploads/                      # Local storage for clinical file attachments
│   ├── middleware/                   # Authentication & Zod request validation
│   ├── repo/                         # SQLite data access repositories
│   └── routes/                       # Express REST API routes
│
├── src/                              # React + TypeScript Frontend
│   ├── index.css                     # Tailwind CSS v4 design tokens
│   ├── main.tsx                      # Client entry point
│   ├── context/                      # AuthContext (sync session validation)
│   ├── routes/                       # React Router configuration & role guards
│   ├── lib/
│   │   ├── api.ts                    # Sushriq Client API SDK & WebSocket factory
│   │   ├── uploadService.ts          # Multipart file upload pipeline
│   │   └── healthcareSolutionsData.ts# Statutory price benchmarks & catalogs
│   ├── components/
│   │   ├── auth/                     # RequireAuth route guard & login cards
│   │   ├── doctor/                   # DoctorQueue & PatientRecordViewer
│   │   ├── patient/                  # VisitStatusCard, HealthTimeline, UploadModal
│   │   ├── reception/                # CheckInFlow, ActiveQueueList, FileManagement
│   │   ├── teleconsult/              # TeleConsultationModal (WebRTC + Chat + Rx)
│   │   └── ui/                       # Clean UI design system components
│   └── pages/
│       ├── LandingPage.tsx           # Public landing page
│       ├── LoginPage.tsx             # Role-based login screen
│       ├── ForbiddenPage.tsx         # HTTP 403 Forbidden page
│       ├── admin/                    # MainAdmin & HospitalAdmin portals
│       ├── doctor/                   # OPD Physician consultation desk
│       ├── patient/                  # Patient health dashboard
│       ├── reception/                # Front desk reception dashboard
│       ├── profile/                  # User profile & credentials management
│       └── solutions/                # The 4 Core Healthcare Pillars
│
└── test/
    └── smoke.ts                      # End-to-end automated smoke test suite
```

---

## 12. Verification, Smoke Tests & Build Status

Sushriq includes an automated end-to-end smoke test suite verifying all 5 user roles, database operations, WebRTC lifecycles, and role guards:

```bash
npm run test:smoke
```

### Test Results (20/20 Passing)
```
=======================================================================
                SUSHRIQ FULL-STACK LOCAL SMOKE TEST SUITE              
=======================================================================

[STEP 1] Running idempotent database seed...
✔ Database seeded cleanly.

[STEP 2] Starting Express backend on port 3099...
✔ Express server active.

--- TEST GROUP 1: Health & Public Directory ---
  ✓ PASS: Backend health check returns 200 and DB connected
  ✓ PASS: Tele-specialists directory returns all seeded doctors
  ✓ PASS: Procedure pricing catalog loaded from SQLite

--- TEST GROUP 2: Authentication & Role Guards ---
  ✓ PASS: Main Admin login returns 200 and role "main_admin"
  ✓ PASS: Session cookie "sushriq_session" issued on login
  ✓ PASS: Session validation /api/auth/me correctly identifies authenticated user
  ✓ PASS: Doctor login returns 200 and role "doctor"

--- TEST GROUP 3: Patient OTP Flow ---
  ✓ PASS: Patient OTP requested and returns Dev OTP
  ✓ PASS: Patient OTP verification succeeds and establishes patient session
  ✓ PASS: Patient cannot access /api/staff (properly blocked with 403 Forbidden)

--- TEST GROUP 4: OPD Queue & OP Generation ---
  ✓ PASS: Receptionist login succeeds
  ✓ PASS: Emergency Passport lookup resolves by ABHA ID
  ✓ PASS: Receptionist check-in succeeds with valid OP session
  ✓ PASS: Transactional OP Number format is OP-YYYY-XXXX

--- TEST GROUP 5: Tele-Consultation & e-Prescription Lifecycle ---
  ✓ PASS: Patient initiates tele-consultation and grants 2hr clinical consent
  ✓ PASS: Doctor accepts consultation and enters active tele-clinic room
  ✓ PASS: In-call chat message persisted to database
  ✓ PASS: Doctor generates official e-Prescription with RX-YYYY-XXXX format
  ✓ PASS: Consultation ended and temporary consent revoked
  ✓ PASS: Prescription is immediately visible in patient longitudinal health timeline

=======================================================================
Test Execution Finished: 20 PASSED, 0 FAILED
=======================================================================
```

### Production Build
```bash
npm run build
```
```
vite v8.3.0 building client environment for production...
transforming...
✓ 1956 modules transformed.
rendering chunks...
dist/index.html                   0.96 kB │ gzip:   0.57 kB
dist/assets/index-ClEjaTRj.css   56.87 kB │ gzip:  10.89 kB
dist/assets/index-CnYglHDG.js   832.23 kB │ gzip: 213.85 kB
✓ built in 732ms
```

---

## License

This project is licensed under the MIT License. Developed for resilient, transparent, and accessible healthcare delivery.
