process.env.NODE_ENV = 'test';
import 'dotenv/config';
import http from 'http';
import { app } from '../server/index.js';
import { seed } from '../server/seed.js';

let server: http.Server;
const PORT = 3099;
const BASE_URL = `http://localhost:${PORT}`;

async function request(path: string, options: RequestInit = {}, cookieHeader?: string) {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (cookieHeader) {
    headers.set('Cookie', cookieHeader);
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, ok: res.ok, data, setCookie };
}

async function runSmokeTests() {
  console.log('\x1b[36m=======================================================================\x1b[0m');
  console.log('\x1b[36m                SUSHRIQ FULL-STACK LOCAL SMOKE TEST SUITE              \x1b[0m');
  console.log('\x1b[36m=======================================================================\x1b[0m\n');

  // 1. Seed fresh database
  console.log('\x1b[33m[STEP 1]\x1b[0m Running idempotent database seed...');
  await seed();
  console.log('\x1b[32m✓ Database seeded cleanly.\x1b[0m\n');

  // 2. Start temporary Express test server
  console.log('\x1b[33m[STEP 2]\x1b[0m Starting Express backend on port ' + PORT + '...');
  await new Promise<void>((resolve) => {
    server = app.listen(PORT, () => {
      resolve();
    });
  });
  console.log('\x1b[32m✓ Express server active.\x1b[0m\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    if (condition) {
      console.log(`  \x1b[32m✓ PASS:\x1b[0m ${testName}`);
      passed++;
    } else {
      console.error(`  \x1b[31m✗ FAIL:\x1b[0m ${testName}`);
      if (details) console.error(`    \x1b[31mDetails:\x1b[0m ${details}`);
      failed++;
    }
  }

  try {
    // TEST 1: Health Endpoint
    console.log('\x1b[34m--- TEST GROUP 1: Health & Public Directory ---\x1b[0m');
    const healthRes = await request('/api/health');
    assert(healthRes.status === 200 && healthRes.data?.status === 'ok' && healthRes.data?.database.includes('SQLite'), 'Backend health check returns 200 and DB connected');

    // TEST 2: Public Doctors Directory
    const dirRes = await request('/api/doctors/directory');
    assert(dirRes.status === 200 && Array.isArray(dirRes.data.doctors) && dirRes.data.doctors.length >= 4, 'Tele-specialists directory returns all seeded doctors');

    // TEST 3: Pricing Catalog
    const procRes = await request('/api/catalog/procedures');
    assert(procRes.status === 200 && procRes.data.procedures.length > 0, 'Procedure pricing catalog loaded from SQLite');

    // TEST GROUP 2: Authentication & Role Guards
    console.log('\n\x1b[34m--- TEST GROUP 2: Authentication & Role Guards ---\x1b[0m');
    // Test 4: Staff Login (Main Admin)
    const adminLogin = await request('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@sushriq.demo', password: 'Sushriq#Admin2026!' }),
    });
    const adminCookie = adminLogin.setCookie?.split(';')[0];
    assert(adminLogin.status === 200 && adminLogin.data.user.role === 'main_admin', 'Main Admin login returns 200 and role "main_admin"');
    assert(Boolean(adminCookie && adminCookie.includes('sushriq_session')), 'Session cookie "sushriq_session" issued on login');

    // Test 5: Verify /api/auth/me for Admin
    const adminMe = await request('/api/auth/me', {}, adminCookie);
    assert(adminMe.status === 200 && adminMe.data.user.name === 'Super Main Admin', 'Session validation /api/auth/me correctly identifies authenticated user');

    // Test 6: Doctor Login
    const doctorLogin = await request('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'dr.vikram@apollo.demo', password: 'Doctor#Vikram2026!' }),
    });
    const doctorCookie = doctorLogin.setCookie?.split(';')[0];
    assert(doctorLogin.status === 200 && doctorLogin.data.user.role === 'doctor', 'Doctor login returns 200 and role "doctor"');

    // Test 7: Patient OTP Request & Verification
    console.log('\n\x1b[34m--- TEST GROUP 3: Patient OTP Flow ---\x1b[0m');
    const otpReq = await request('/api/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone: '+91 98765 43210' }),
    });
    assert(otpReq.status === 200 && Boolean(otpReq.data.devOtp), 'Patient OTP requested and returns Dev OTP');

    const devOtp = otpReq.data.devOtp;
    const otpVerify = await request('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone: '+91 98765 43210', code: devOtp }),
    });
    const patientCookie = otpVerify.setCookie?.split(';')[0];
    assert(otpVerify.status === 200 && otpVerify.data.user?.role === 'patient', 'Patient OTP verification succeeds and establishes patient session', JSON.stringify(otpVerify));

    // Test 8: Role Guard (403 Forbidden check)
    const patientStaffAccess = await request('/api/staff', {}, patientCookie);
    assert(patientStaffAccess.status === 403, 'Patient cannot access /api/staff (properly blocked with 403 Forbidden)');

    // TEST GROUP 4: OPD Queue & Transactional OP Number
    console.log('\n\x1b[34m--- TEST GROUP 4: OPD Queue & OP Generation ---\x1b[0m');
    // Login as Receptionist
    const recLogin = await request('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'reception@apollo.demo', password: 'Reception#Priya2026!' }),
    });
    const recCookie = recLogin.setCookie?.split(';')[0];
    assert(recLogin.status === 200 && recLogin.data.user.role === 'receptionist', 'Receptionist login succeeds');

    // Patient lookup
    const lookupRes = await request('/api/patients/lookup?q=ABHA-2026-9021-4412');
    assert(lookupRes.status === 200 && lookupRes.data.passport.name === 'Rahul Mehra', 'Emergency Passport lookup resolves by ABHA ID');

    // Check-in patient
    const checkInRes = await request('/api/queue/check-in', {
      method: 'POST',
      body: JSON.stringify({
        patientId: 'pat-rahul',
        hospitalId: 'hosp-apollo',
        doctorId: 'doc-vikram',
      }),
    }, recCookie);
    assert(checkInRes.status === 200 || checkInRes.status === 201, 'Receptionist check-in succeeds with valid OP session');
    assert(Boolean(checkInRes.data.session.op_number.startsWith('OP-')), 'Transactional OP Number format is OP-YYYY-XXXX');

    // TEST GROUP 5: Tele-Consultation & e-Prescription Lifecycle
    console.log('\n\x1b[34m--- TEST GROUP 5: Tele-Consultation & e-Prescription Lifecycle ---\x1b[0m');
    // 1. Patient requests tele-consultation with Dr. Vikram
    const consultReq = await request('/api/consultations/request', {
      method: 'POST',
      body: JSON.stringify({
        doctorId: 'doc-vikram',
        consentScope: 'summary_and_prescriptions',
      }),
    }, patientCookie);
    assert(consultReq.status === 201 && consultReq.data.consultation.status === 'requested', 'Patient initiates tele-consultation and grants 2hr clinical consent');
    const consultationId = consultReq.data.consultation.id;

    // 2. Doctor accepts consultation
    const acceptRes = await request(`/api/consultations/${consultationId}/accept`, {
      method: 'POST',
    }, doctorCookie);
    assert(acceptRes.status === 200, 'Doctor accepts consultation and enters active tele-clinic room');

    // 3. In-call chat message
    const chatRes = await request(`/api/consultations/${consultationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: 'Hello doctor, reviewing my BP values.' }),
    }, patientCookie);
    assert(chatRes.status === 200 || chatRes.status === 201, 'In-call chat message persisted to database');

    // 4. Doctor creates e-Prescription
    const rxRes = await request(`/api/consultations/${consultationId}/prescription`, {
      method: 'POST',
      body: JSON.stringify({
        diagnosis: 'Essential Hypertension Grade 1',
        medications: [
          { name: 'Telmisartan', dosage: '40mg', frequency: 'OD after breakfast', duration: '30 days' },
        ],
        advice: 'Reduce dietary salt intake and monitor daily morning BP.',
        followUpDate: '2026-12-05',
      }),
    }, doctorCookie);
    assert(rxRes.status === 201 && Boolean(rxRes.data.rxNumber.startsWith('RX-')), 'Doctor generates official e-Prescription with RX-YYYY-XXXX format');

    // 5. End consultation
    const endRes = await request(`/api/consultations/${consultationId}/end`, {
      method: 'POST',
    }, doctorCookie);
    assert(endRes.status === 200, 'Consultation ended and temporary consent revoked');

    // 6. Check that prescription appears in patient records
    const patientRecords = await request('/api/records/patient/pat-rahul', {}, patientCookie);
    const hasRx = patientRecords.data.records.some((r: any) => r.type === 'prescription');
    assert(hasRx, 'Prescription is immediately visible in patient longitudinal health timeline');

    // 7. Call history stored for both patient and doctor
    const patCallHist = await request('/api/consultations/history/me', {}, patientCookie);
    const docCallHist = await request('/api/consultations/history/me', {}, doctorCookie);
    assert(
      patCallHist.status === 200 && patCallHist.data.history.some((h: any) => h.consultation_id === consultationId),
      'Call history stored and visible to patient'
    );
    assert(
      docCallHist.status === 200 && docCallHist.data.history.some((h: any) => h.consultation_id === consultationId),
      'Call history stored and visible to doctor'
    );

    // 8. Blood Bank & Ambulance role access: allowed for patient/doctor, 403 for main_admin
    const patBlood = await request('/api/blood-bank/donors', {}, patientCookie);
    const docAmb = await request('/api/ambulance/units', {}, doctorCookie);
    assert(patBlood.status === 200 && docAmb.status === 200, 'Patient and Doctor can access Blood Bank & Ambulance endpoints');

    const mainAdminLogin = await request('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@sushriq.demo', password: 'Sushriq#Admin2026!' }),
    });
    const mainAdminCookie = mainAdminLogin.setCookie?.split(';')[0] || '';
    const adminBlood = await request('/api/blood-bank/donors', {}, mainAdminCookie);
    const adminAmb = await request('/api/ambulance/units', {}, mainAdminCookie);
    assert(adminBlood.status === 403 && adminAmb.status === 403, 'Main Admin is blocked (403) from Blood Bank & Ambulance endpoints');

    // 9. Main Admin user management + self-protection
    const allUsersRes = await request('/api/admin/users', {}, mainAdminCookie);
    assert(allUsersRes.status === 200 && Array.isArray(allUsersRes.data.users), 'Main Admin can list all platform users');
    const selfToggle = await request('/api/admin/users/admin-main/toggle-status', { method: 'POST' }, mainAdminCookie);
    const selfDelete = await request('/api/admin/users/admin-main', { method: 'DELETE' }, mainAdminCookie);
    assert(selfToggle.status === 403 && selfDelete.status === 403, 'Main Admin cannot deactivate or delete their own account');

    // 10. AI Data Isolation
    const aiPatRes = await request('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ question: 'Summarize my medical records' }),
    }, patientCookie);
    const aiAdminRes = await request('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ question: 'Show patient records' }),
    }, mainAdminCookie);
    assert(
      aiPatRes.status === 200 && aiPatRes.data.scope === 'patient_self',
      'AI endpoint scopes patient queries strictly to patient_self'
    );
    assert(
      aiAdminRes.status === 200 && aiAdminRes.data.scope === 'non_clinical_role',
      'AI endpoint isolates non-clinical roles from patient records'
    );

  } catch (err: any) {
    console.error('\n\x1b[31mUnexpected Test Exception:\x1b[0m', err);
    failed++;
  } finally {
    server.close();
    console.log('\n\x1b[36m=======================================================================\x1b[0m');
    console.log(`Test Execution Finished: \x1b[32m${passed} PASSED\x1b[0m, \x1b[${failed > 0 ? '31' : '32'}m${failed} FAILED\x1b[0m`);
    console.log('\x1b[36m=======================================================================\x1b[0m');
    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  }
}

runSmokeTests().catch((err) => {
  console.error('Fatal smoke test runner error:', err);
  process.exit(1);
});
