# Sushriq Platform Audit & Migration Blueprint

> **Date:** 2026-11-05  
> **Status:** Phase 0 Complete — Baseline Audit

---

## A. Complete Inventory

### 1. Routes & Role Access Table
| Route | Component | Guard / Allowed Roles | Purpose / Status |
|---|---|---|---|
| `/` | `LandingPage` | Public (Anonymous or Authenticated) | Main landing, hero, core healthcare pillars, how it works |
| `/login` | `LoginPage` | Public (Anonymous) | Single 400px card with role selector tabs and credentials form |
| `/pricing-transparency` | `ProcedurePricingPage` | Public | Surgical procedure statutory pricing, hospital tiers, bill auditor |
| `/pricing` | `Navigate` | Public | Redirects to `/pricing-transparency` |
| `/tele-specialists` | `TeleSpecialistPage` | Public / Patient | Telemedicine directory with real doctor presence and WebRTC modal |
| `/telemedicine` | `Navigate` | Public | Redirects to `/tele-specialists` |
| `/emergency-passport` | `EmergencyPassportPage` | Public / Patient / ER | Emergency medical history, verified allergies, medications, FHIR export |
| `/passport` | `Navigate` | Public | Redirects to `/emergency-passport` |
| `/pharmacy-comparison` | `PharmaComparisonPage` | Public | Plain prescription medicine pricing lookup across pharmacies |
| `/pharmacy` | `Navigate` | Public | Redirects to `/pharmacy-comparison` |
| `/patient` | `PatientDashboard` | `RequireAuth(['patient'])` | Patient home: demographics, active visit queue pass, uploaded records |
| `/doctor` | `DoctorDashboard` | `RequireAuth(['doctor'])` | Doctor home: live OPD queue, presence toggle, tele-consultation requests |
| `/doctor/patient/:opNumber`| `DoctorPatientDetail` | `RequireAuth(['doctor'])` | Read-only consultation view for patient under active consultation |
| `/reception` | `ReceptionDashboard` | `RequireAuth(['receptionist'])` | Front desk OPD check-in flow, patient registration, document attachment |
| `/admin` | `AdminDashboard` | `RequireAuth(['main_admin', 'hospital_admin', 'admin'])` | Dispatcher routing admin user to main or hospital admin dashboard |
| `/admin/main` | `MainAdminDashboard` | `RequireAuth(['main_admin', 'admin'])` | Network-wide hospital facilities and hospital admin accounts |
| `/admin/hospital` | `HospitalAdminDashboard` | `RequireAuth(['hospital_admin', 'admin'])`| Single hospital staff roster (doctors, receptionists) and patient directory |
| `/profile` | `ProfilePage` | `RequireAuth` (all roles) | User profile details and password change |
| `*` | Catch-all redirect | Wildcard | Redirects authenticated users to role home, unauthenticated to `/` |

---

### 2. File Inventory by Layer

#### Pages (`src/pages/`)
- `LandingPage.tsx`: Public landing page.
- `LoginPage.tsx`: Authentication screen.
- `patient/PatientDashboard.tsx`: Patient portal.
- `doctor/DoctorDashboard.tsx`: Doctor OPD desk & consultation queue.
- `doctor/DoctorPatientDetail.tsx`: Doctor patient record viewer route wrapper.
- `doctor/DoctorIntelligencePanel.tsx`: Hindsight memory panel (*Target for removal in Phase 1*).
- `reception/ReceptionDashboard.tsx`: Receptionist desk & queue management.
- `admin/AdminDashboard.tsx`: Admin routing dispatcher.
- `admin/MainAdminDashboard.tsx`: Main system administrator workspace.
- `admin/HospitalAdminDashboard.tsx`: Hospital facility administrator workspace.
- `profile/ProfilePage.tsx`: Staff profile and credentials management.
- `solutions/ProcedurePricingPage.tsx`: Procedure statutory pricing and benchmark auditor.
- `solutions/TeleSpecialistPage.tsx`: Telemedicine directory and tele-clinic modal.
- `solutions/EmergencyPassportPage.tsx`: Emergency clinical history and passport lookup.
- `solutions/PharmaComparisonPage.tsx`: Medicine price transparency directory.

#### Components (`src/components/`)
- **Admin**:
  - `admin/components/ActivePatientsQueue.tsx`: Active sessions list for hospital admin.
  - `admin/components/DoctorsList.tsx`: Hospital doctor roster with active/inactive toggles.
  - `admin/components/ReceptionistsList.tsx`: Hospital receptionist roster.
  - `admin/components/PatientSearchBar.tsx`: Search input for patient directory.
  - `admin/components/PatientDetailsPanel.tsx`: Patient records view for hospital admin.
  - `admin/components/HospitalAdminStats.tsx`: StatRow wrapper for hospital admin metrics.
  - `admin/components/MainAdminStats.tsx`: StatRow wrapper for main admin metrics.
  - `admin/tabs/HospitalsManagement.tsx`: Hospital facility list and creation trigger.
  - `admin/tabs/HospitalAdminsManagement.tsx`: Hospital administrator accounts management.
  - `admin/tabs/StaffManagement.tsx`: Tabs for doctors and reception staff.
  - `admin/tabs/PatientsManagement.tsx`: Patient directory and active queue.
  - `admin/modals/CreateHospitalModal.tsx`: Modal to register hospital facility.
  - `admin/modals/CreateHospitalAdminModal.tsx`: Modal to create hospital admin account.
  - `admin/modals/CreateDoctorModal.tsx`: Modal to add doctor to roster.
  - `admin/modals/CreateReceptionistModal.tsx`: Modal to add receptionist to roster.
- **Doctor**:
  - `doctor/DoctorQueue.tsx`: Assigned OPD consultation queue cards.
  - `doctor/PatientQueueList.tsx`: List of waiting patients.
  - `doctor/PatientRecordViewer.tsx`: Clinical history, vitals, and documents viewer.
  - `doctor/PatientRecordView.tsx`: Simplified record display.
  - `doctor/MemoryGrowthTimeline.tsx`: Hindsight AI timeline visualization (*Target for removal in Phase 1*).
- **Patient**:
  - `patient/VisitStatusCard.tsx`: Active OPD session status card with OP number.
  - `patient/CheckInPass.tsx`: Patient QR / passcode display for desk check-in.
  - `patient/PatientUploadModal.tsx`: Direct patient document upload modal.
  - `patient/PhoneUpdateForm.tsx`: Phone number change form.
  - `patient/RecordDetailPanel.tsx`: Clinical record modal details viewer.
  - `patient/EmbeddedDocumentViewer.tsx`: Document preview component.
  - `patient/HealthTimeline.tsx`: Historical consultations timeline.
  - `patient/ChatWidget.tsx`: Groq / Hindsight AI chat widget (*Target for removal in Phase 1*).
- **Reception**:
  - `reception/CheckInFlow.tsx`: Patient verification, OP number generation, and doctor queue routing.
  - `reception/ActiveQueueList.tsx`: Real-time waiting queue with status badges.
  - `reception/FileManagementPanel.tsx`: File attachment to active patient visit.
  - `reception/VitalsForm.tsx`: Entry form for BP, heart rate, temp, SpO2.
- **Landing & Layout**:
  - `landing/HeroSection.tsx`: Clean sentence-case landing hero.
  - `landing/SolutionsPillarsSection.tsx`: 2-column healthcare pillars breakdown.
  - `landing/HowItWorksSection.tsx`: 3-step operations row.
  - `landing/LoginPanel.tsx`: Role selector segmented control and login forms.
  - `landing/RoleTabs.tsx`: Segmented control component for 5 roles.
  - `landing/PatientLoginForm.tsx`: Patient phone input and OTP verification.
  - `landing/StaffLoginForm.tsx`: Staff email/password credentials form.
  - `layout/AppHeader.tsx`: 64px white navbar with 1px border and logo gradient mark.
  - `layout/AppFooter.tsx`: 1120px max-width centered footer.
  - `layout/PageContainer.tsx`: Standard page wrapper.
- **UI Primitives (`src/components/ui/`)**:
  - `Button.tsx`: Solid accent primary, secondary with 1px border, text variant.
  - `Card.tsx`: 12px radius, 1px `#E8ECF3` border, zero shadow.
  - `Input.tsx`: 44px height, 8px radius, 2px focus ring.
  - `Chip.tsx`: Quiet filter chip (`#EFF4FF` tint on active).
  - `Badge.tsx`: Sentence-case status badge.
  - `Tabs.tsx`: Segmented or 2px underline text tabs.
  - `Dialog.tsx`: Modal dialog with backdrop and escape handling.
  - `PageHeader.tsx`: 32px semibold title and 15px subtitle.
  - `StatRow.tsx`: 3-number divided metrics block.
  - `Select.tsx`: Standard select input wrapper.
- **Auth & Demo**:
  - `auth/RequireAuth.tsx`: Route guard enforcing user roles and loading state.
  - `DemoCredentialsButton.tsx`: Quick credentials helper for demo accounts.

#### Hooks (`src/hooks/`)
- `useRealTimeListeners.ts`: Real-time subscriptions for Firestore collections (`hospitals`, `staff`, `sessions`, `records`). (*To be replaced with local REST/WS in Phase 2*).

#### Contexts (`src/context/`)
- `AuthContext.tsx`: Firebase auth state listener, role resolution, staff and patient login handlers. (*To be replaced with local session auth in Phase 3*).

#### Services & Utilities (`src/lib/`)
- `firebase.ts`: Firebase SDK app initialization, auth, firestore, storage exports (*Target for removal in Phase 1*).
- `firestore.ts`: Firestore database helper methods (*Target for replacement with local backend client in Phase 2*).
- `cloudinary.ts`: Cloudinary signed/unsigned image upload (*Target for removal in Phase 1*).
- `aiExplainer.ts`: Groq SDK LLM vision & text prompts (*Target for removal in Phase 1*).
- `hindsight.ts`: Vectorize.io agent memory client (*Target for removal in Phase 1*).
- `chatService.ts`: Groq & Hindsight AI chatbot service (*Target for removal in Phase 1*).
- `ocr.ts`: Tesseract.js optical character recognition (*Target for removal in Phase 1*).
- `uploadService.ts`: Composite upload pipeline connecting Cloudinary, OCR, Groq, and Hindsight (*Target for replacement in Phase 2*).
- `otpVerifier.ts`: Firebase phone auth verification wrapper (*Target for replacement in Phase 3*).
- `opNumber.ts`: Transactional OP number formatting utility.
- `staffAccountCreator.ts`: Secondary Firebase app instance account creator (*Target for replacement in Phase 2/3*).
- `healthcareSolutionsData.ts`: Static datasets for procedures, medicines, emergency records, and tele-specialists.
- `animations.ts`: Lightweight UI animations.

---

### 3. External Calls Inventory (100% External Dependencies Identified)

1. **Firebase Authentication**: `identitytoolkit.googleapis.com`, `securetoken.googleapis.com` (Used in `firebase.ts`, `AuthContext.tsx`, `StaffLoginForm.tsx`, `PatientLoginForm.tsx`, `staffAccountCreator.ts`, `seedMockData.ts`).
2. **Firebase Firestore**: `firestore.googleapis.com` (Used in `firestore.ts`, `useRealTimeListeners.ts`, `pushData.js`, `resetDatabaseAndCreateMainAdmin.js`).
3. **Firebase Storage**: `firebasestorage.googleapis.com` (Referenced in config/rules).
4. **Cloudinary**: `api.cloudinary.com` (Used in `cloudinary.ts`, `uploadService.ts`, `EmbeddedDocumentViewer.tsx`).
5. **Groq SDK (LLM)**: `api.groq.com` (Used in `aiExplainer.ts`, `chatService.ts`).
6. **Vectorize.io (Hindsight Agent Memory)**: `api.hindsight.vectorize.io` (Used in `hindsight.ts`, `DoctorIntelligencePanel.tsx`, `MemoryGrowthTimeline.tsx`, `chatService.ts`).
7. **Tesseract.js Language Data CDN**: `tessdata.projectnaptha.com` / GitHub CDN (Queried dynamically by `tesseract.js` in `ocr.ts`).
8. **Google Fonts**: `fonts.googleapis.com`, `fonts.gstatic.com` (Linked in `index.html`).

---

## B. Bug List

| ID | File:Line | Issue Description | Severity | Fix |
|---|---|---|---|---|
| BUG-01 | `src/context/AuthContext.tsx:51-118`, `src/routes/router.tsx:111-132`, `src/components/auth/RequireAuth.tsx:25-27` | **Auth redirect loop**: When a user logs in, `signInWithEmailAndPassword` resolves, but `onAuthStateChanged` triggers asynchronously. While Firestore loads `currentStaff` or `currentPatient`, `role` is temporarily `null`. `router.tsx` wildcard catch-all detects `isLoggedIn` with `role == null` or `RequireAuth` sees missing credentials and redirects back to `/`. `LoginPage` then redirects forward again, creating an infinite redirect loop. | **Blocker** | Replace asynchronous multi-stage Firebase auth with atomic local session check. `AuthContext` must expose `status: "loading" \| "authenticated" \| "anonymous"`. Guards render a loader while `status === "loading"` and never redirect until verification completes. |
| BUG-02 | `src/pages/solutions/TeleSpecialistPage.tsx:447` | **Tele-clinic end-call button displays "&"**: The button text reads `End & Rx` with no icon, and the ampersand rendered in text caused visual defects. | **Major** | Rebuild tele-clinic modal with a proper red `PhoneOff` icon and clear "End consultation" label. |
| BUG-03 | `src/pages/solutions/TeleSpecialistPage.tsx:421` | **Directory filter leaked as patient info**: Modal video panel displayed `Patient view (${selectedCity})`, which leaked whatever city filter the user happened to click in the directory instead of showing real patient details. | **Major** | Bind local video tile to authenticated patient's actual name and age/gender from active session. |
| BUG-04 | `src/pages/solutions/TeleSpecialistPage.tsx:428-449` | **Controls not wired to real WebRTC media tracks**: The mic and camera toggles in the tele-clinic modal merely toggled React boolean states (`micMuted`, `videoDisabled`) without connecting to `MediaStreamTrack.enabled`. | **Blocker** | Wire toggles directly to real browser `navigator.mediaDevices.getUserMedia` audio and video tracks. |
| BUG-05 | `src/pages/solutions/TeleSpecialistPage.tsx:454-493` | **Cramped chat bubbles and lack of message persistence**: Chat window is locked at 176px height (`h-44`), bubble max-width is constrained, messages are kept in volatile local component state and lost when modal closes. | **Major** | Rebuild chat component with flexible auto-scroll container, appropriate bubble widths, and WebSocket-backed persistence to `consultation_messages`. |
| BUG-06 | `src/pages/solutions/TeleSpecialistPage.tsx:396-537` | **Missing modal accessibility & body scroll lock**: Modal does not trap keyboard focus, pressing `Escape` closes without confirming termination of active consultation, and background page scrolls while modal is open. | **Major** | Add keyboard focus trap, escape key handling with confirmation prompt, and `document.body.style.overflow = 'hidden'` lock while in call. |
| BUG-07 | `src/pages/solutions/TeleSpecialistPage.tsx:36-120` | **Fake doctor data presented as real**: Hardcoded list of 4 doctors with synthetic ratings, fake "Online" status, hardcoded wait times, and unverified hospital claims. | **Major** | Delete hardcoded `TELE_SPECIALISTS` array. Load tele-doctors dynamically from SQLite DB where `tele_enabled = 1`. Derive presence from active WebSocket connection. |
| BUG-08 | `src/pages/solutions/PharmaComparisonPage.tsx:288-308` | **Dead buttons / simulated actions**: "Lock Price" button merely fires a browser `alert()` and sets a local state flag without real booking or store integration. | **Minor** | Remove fake "Lock price" state; display clean, transparent pharmacy price table with verified contact details. |
| BUG-09 | `src/pages/solutions/ProcedurePricingPage.tsx:59-86` | **Audit check form lacks validation**: Entering negative or non-numeric values produces invalid variance calculations. | **Minor** | Add zod / numeric validation for procedure bill audit amounts. |
| BUG-10 | `src/components/patient/PhoneUpdateForm.tsx:48-60` | **Unhandled promise rejection on Firestore update**: Network failure or permission error during phone update logs to console but leaves user stuck in disabled state. | **Minor** | Add proper error display banner and reset submit button state on failure. |
| BUG-11 | `src/pages/admin/modals/CreateDoctorModal.tsx:23-44` | **Secondary Firebase App creation failure**: `staffAccountCreator.ts` initializes a secondary Firebase app named `staff-account-creator`. If Firebase Auth fails, errors are uninformative and leave orphaned state. | **Major** | Replace with server-side `POST /api/staff` endpoint that hashes password with `scrypt` and returns structured JSON error. |
| BUG-12 | `src/routes/router.tsx:63-71` | **Admin route dispatch ambiguity**: `/admin` routes to `AdminDashboard` which manually checks `role === 'main_admin'` vs `hospital_admin`. If role is missing, it silently falls back to `MainAdminDashboard`, potentially leaking admin UI shell. | **Major** | Enforce strict server-side authorization and client 403 fallback. |
| BUG-13 | `index.html:8-10` | **External font CDN dependency**: Connects to `fonts.googleapis.com` and `fonts.gstatic.com`. If internet is disconnected, page load stalls or logs network error. | **Minor** | Fall back to system font stack: `Inter, system-ui, -apple-system, sans-serif`. |
| BUG-14 | `src/components/patient/VisitStatusCard.tsx:46` | **Missing empty / loading state for active visit**: If an active session document has corrupt status or missing hospital name, component renders blank dashes. | **Minor** | Implement robust fallback display and clear empty state. |
| BUG-15 | `src/components/reception/ActiveQueueList.tsx:65-90` | **Missing optimistic lock / double-check-in protection**: Rapid clicking by receptionist can generate duplicate queue entries. | **Major** | Implement duplicate-submit protection and server-side uniqueness constraint on active patient visits. |

---

## C. Removal List

| Component / File / Package | Reason for Complete Removal |
|---|---|
| `firebase` & `firebase-tools` | Cloud service dependency. Replaced by local Express + SQLite backend. |
| `firestore.rules` & `storage.rules` | Firebase security rules. Replaced by server-side authorization middleware in `/server`. |
| `.firebaserc` & `firebase.json` | Firebase CLI configuration files. Not needed for local operation. |
| `src/lib/firebase.ts` & `src/lib/firestore.ts` | Firebase client SDK initialization and queries. Replaced by typed REST client `/src/lib/api.ts`. |
| `src/lib/cloudinary.ts` | Third-party cloud storage. Replaced by local disk storage under `/server/uploads`. |
| `groq-sdk` & `src/lib/aiExplainer.ts` | External cloud LLM calls for document explanations. Strictly removed per Phase 1 rule 1 & 2. |
| `@vectorize-io/hindsight-client` & `src/lib/hindsight.ts` | External agent memory cloud API requiring API keys. Removed per Phase 1 rule 2. |
| `src/lib/chatService.ts` | Patient AI chatbot calling Groq & Hindsight. Removed per Phase 1 rule 1 & 2. |
| `src/components/patient/ChatWidget.tsx` | AI chatbot UI floating button and chat window. Removed per Phase 1 rule 1. |
| `src/pages/doctor/DoctorIntelligencePanel.tsx` | Doctor AI memory growth analysis panel. Removed per Phase 1 rule 2. |
| `src/components/doctor/MemoryGrowthTimeline.tsx` | Vectorize memory timeline visualization. Removed per Phase 1 rule 2. |
| `tesseract.js` & `src/lib/ocr.ts` | Heavy language data CDN download (not bundled locally in `/public`). Removed per Phase 1 rule 4 in favor of fast manual entry + file attach. |
| `src/lib/otpVerifier.ts` | Firebase phone auth recaptcha verification. Replaced by local server OTP endpoint. |
| `src/lib/staffAccountCreator.ts` | Client-side secondary Firebase app hack. Replaced by clean `POST /api/staff` endpoint. |
| `pushData.js` & `resetDatabaseAndCreateMainAdmin.js` | Legacy Firebase seeding scripts. Replaced by local `npm run seed`. |
| `src/scripts/seedMockData.ts` & `seedDemoPatientHistory.ts` | Firebase-dependent seed scripts. Replaced by SQLite database seeder `/server/seed.ts`. |
| AI Alternative & Recommendation blocks in `PharmaComparisonPage.tsx` | Medicine suggestions / AI comparison features removed. Retained purely as plain price lookup. |

---

## D. Final Decisions Made

1. **Local Database Selection**:
   - Primary: `better-sqlite3` storing database file at `/server/data/sushriq.db` (git-ignored).
   - Windows Fallback: If `better-sqlite3` native build fails during install on this Windows environment, immediately switch to `lowdb` (JSON file storage) behind the identical repository interface (`/server/repo`).
2. **Password Hashing**:
   - Built-in `node:crypto` `scrypt` with a cryptographically secure random 16-byte salt and constant-time comparison. Zero native dependencies like `bcrypt`.
3. **Session Management**:
   - Random 32-byte hexadecimal session tokens stored in the database `sessions` table.
   - Delivered via `httpOnly`, `SameSite=Lax`, `Path=/` cookie named `sushriq_session`.
4. **Client-Server Orchestration**:
   - `concurrently` running Vite dev server (`http://localhost:5173`) and Node Express server (`http://localhost:3001`).
   - Vite proxy routes `/api` to `http://localhost:3001/api` and `/ws` to `ws://localhost:3001/ws`.
5. **OCR Strategy**:
   - Tesseract language data files (`eng.traineddata`) require 15MB+ external network CDN fetches unless bundled. To guarantee 100% offline localhost reliability, OCR is removed. Receptionists and patients enter document metadata manually and attach files directly.
6. **WebRTC Tele-Clinic Signaling**:
   - Native browser `RTCPeerConnection` for 1:1 video/audio between two browser tabs on `localhost`.
   - Signaling (offer, answer, ICE candidates) handled entirely over the local WebSocket server (`/ws`).
   - STUN/TURN disabled since both peers connect on localhost/LAN.
7. **Demo Data Transparency**:
   - All seeded hospitals, doctors, receptionists, and patients are tagged with explicit `DEMO DATA` indicators in the UI to prevent any false claims of external institution verification.
