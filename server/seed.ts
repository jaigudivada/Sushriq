import 'dotenv/config';
import { initDatabase, db } from './db.js';
import { hashPassword } from './crypto.js';
import { PROCEDURE_PRICING_DATABASE, MEDICINE_PRICE_DATABASE } from '../src/lib/healthcareSolutionsData.js';

export async function seed() {
  console.log('\x1b[34m[SEED]\x1b[0m Initializing database schema...');
  initDatabase();

  console.log('\x1b[34m[SEED]\x1b[0m Clearing old data (idempotent seed)...');
  db.exec(`
    DELETE FROM consultation_messages;
    DELETE FROM consents;
    DELETE FROM prescriptions;
    DELETE FROM consultations;
    DELETE FROM queue_entries;
    DELETE FROM records;
    DELETE FROM patients;
    DELETE FROM doctors;
    DELETE FROM sessions;
    DELETE FROM otps;
    DELETE FROM users;
    DELETE FROM hospitals;
    DELETE FROM medicines;
    DELETE FROM procedures;
  `);

  console.log('\x1b[34m[SEED]\x1b[0m Creating hospitals...');
  const insertHospital = db.prepare(`
    INSERT INTO hospitals (id, name, code, city, address, contact_number, email, status, departments)
    VALUES (@id, @name, @code, @city, @address, @contact_number, @email, @status, @departments)
  `);

  insertHospital.run({
    id: 'hosp-apollo',
    name: 'Apollo Health City',
    code: 'APO-HYD-01',
    city: 'Hyderabad',
    address: 'Road No 72, Jubilee Hills, Hyderabad',
    contact_number: '+91 40 2360 7777',
    email: 'info@apollo.demo',
    status: 'active',
    departments: JSON.stringify(['Cardiology', 'Pediatrics', 'General Surgery', 'Orthopedics', 'Emergency Care']),
  });

  insertHospital.run({
    id: 'hosp-fortis',
    name: 'Fortis Healthcare',
    code: 'FOR-BLR-02',
    city: 'Bengaluru',
    address: 'Bannerghatta Road, Opposite IIMB, Bengaluru',
    contact_number: '+91 80 6621 4444',
    email: 'info@fortis.demo',
    status: 'active',
    departments: JSON.stringify(['Medical Oncology', 'Rheumatology', 'Cardiology', 'Emergency Care']),
  });

  console.log('\x1b[34m[SEED]\x1b[0m Creating staff accounts...');
  const insertUser = db.prepare(`
    INSERT INTO users (id, role, name, email, phone, password_hash, must_change_password, hospital_id, status)
    VALUES (@id, @role, @name, @email, @phone, @password_hash, @must_change_password, @hospital_id, @status)
  `);

  const insertDoctor = db.prepare(`
    INSERT INTO doctors (user_id, specialty, qualifications, hospital_affiliation, city, years_exp, consult_fee, tele_enabled, is_available, is_online, bio)
    VALUES (@user_id, @specialty, @qualifications, @hospital_affiliation, @city, @years_exp, @consult_fee, @tele_enabled, @is_available, @is_online, @bio)
  `);

  // 1. Main Admin
  const mainAdminHash = await hashPassword('Sushriq#Admin2026!');
  insertUser.run({
    id: 'admin-main',
    role: 'main_admin',
    name: 'Super Main Admin',
    email: 'admin@sushriq.demo',
    phone: null,
    password_hash: mainAdminHash,
    must_change_password: 0,
    hospital_id: null,
    status: 'active',
  });

  // 2. Hospital Admins
  const apolloAdminHash = await hashPassword('Sushriq#Apollo2026!');
  insertUser.run({
    id: 'admin-apollo',
    role: 'hospital_admin',
    name: 'Apollo Hospital Admin',
    email: 'admin@apollo.demo',
    phone: null,
    password_hash: apolloAdminHash,
    must_change_password: 0,
    hospital_id: 'hosp-apollo',
    status: 'active',
  });

  const fortisAdminHash = await hashPassword('Sushriq#Fortis2026!');
  insertUser.run({
    id: 'admin-fortis',
    role: 'hospital_admin',
    name: 'Fortis Hospital Admin',
    email: 'admin@fortis.demo',
    phone: null,
    password_hash: fortisAdminHash,
    must_change_password: 0,
    hospital_id: 'hosp-fortis',
    status: 'active',
  });

  // 3. Doctors (4 across different specialties, tele_enabled = 1)
  const doc1Hash = await hashPassword('Doctor#Vikram2026!');
  insertUser.run({
    id: 'doc-vikram',
    role: 'doctor',
    name: 'Dr. Vikramaditya Reddy',
    email: 'dr.vikram@apollo.demo',
    phone: null,
    password_hash: doc1Hash,
    must_change_password: 0,
    hospital_id: 'hosp-apollo',
    status: 'active',
  });
  insertDoctor.run({
    user_id: 'doc-vikram',
    specialty: 'Interventional Cardiology',
    qualifications: 'DM (Cardiology), MD, FACC',
    hospital_affiliation: 'Apollo Health City',
    city: 'Hyderabad',
    years_exp: 18,
    consult_fee: 950,
    tele_enabled: 1,
    is_available: 1,
    is_online: 1, // Ready for tele-consultation test
    bio: 'Senior Interventional Cardiologist specializing in complex coronary angioplasty, heart failure, and structural cardiology.',
  });

  const doc2Hash = await hashPassword('Doctor#Shalini2026!');
  insertUser.run({
    id: 'doc-shalini',
    role: 'doctor',
    name: 'Dr. Shalini Kulkarni',
    email: 'dr.shalini@apollo.demo',
    phone: null,
    password_hash: doc2Hash,
    must_change_password: 0,
    hospital_id: 'hosp-apollo',
    status: 'active',
  });
  insertDoctor.run({
    user_id: 'doc-shalini',
    specialty: 'Pediatric Neurology',
    qualifications: 'DM (Neurology), MD (Pediatrics), AIIMS',
    hospital_affiliation: 'Apollo Health City',
    city: 'Bengaluru',
    years_exp: 15,
    consult_fee: 1100,
    tele_enabled: 1,
    is_available: 1,
    is_online: 1,
    bio: 'Pediatric Neurologist with extensive expertise in pediatric epilepsy, neurodevelopmental conditions, and neonatal neurocritical care.',
  });

  const doc3Hash = await hashPassword('Doctor#Aniruddha2026!');
  insertUser.run({
    id: 'doc-aniruddha',
    role: 'doctor',
    name: 'Dr. Aniruddha Sengupta',
    email: 'dr.aniruddha@fortis.demo',
    phone: null,
    password_hash: doc3Hash,
    must_change_password: 0,
    hospital_id: 'hosp-fortis',
    status: 'active',
  });
  insertDoctor.run({
    user_id: 'doc-aniruddha',
    specialty: 'Medical Oncology',
    qualifications: 'DM (Medical Oncology), Tata Memorial',
    hospital_affiliation: 'Fortis Healthcare',
    city: 'Mumbai',
    years_exp: 20,
    consult_fee: 1200,
    tele_enabled: 1,
    is_available: 1,
    is_online: 1,
    bio: 'Chief Medical Oncologist leading targeted chemotherapy, precision oncology, and immunotherapy management.',
  });

  const doc4Hash = await hashPassword('Doctor#Meera2026!');
  insertUser.run({
    id: 'doc-meera',
    role: 'doctor',
    name: 'Dr. Meera Nambiar',
    email: 'dr.meera@fortis.demo',
    phone: null,
    password_hash: doc4Hash,
    must_change_password: 0,
    hospital_id: 'hosp-fortis',
    status: 'active',
  });
  insertDoctor.run({
    user_id: 'doc-meera',
    specialty: 'Rheumatology & Autoimmune',
    qualifications: 'DNB (Rheumatology), MD, FRCP',
    hospital_affiliation: 'Fortis Healthcare',
    city: 'Delhi-NCR',
    years_exp: 14,
    consult_fee: 900,
    tele_enabled: 1,
    is_available: 1,
    is_online: 0, // Starts offline to demonstrate offline indicator
    bio: 'Consultant Rheumatologist focusing on rheumatoid arthritis, systemic lupus erythematosus, and biological therapies.',
  });

  // 4. Receptionists (1 per hospital)
  const priyaHash = await hashPassword('Reception#Priya2026!');
  insertUser.run({
    id: 'rec-priya',
    role: 'receptionist',
    name: 'Priya Verma',
    email: 'reception@apollo.demo',
    phone: null,
    password_hash: priyaHash,
    must_change_password: 0,
    hospital_id: 'hosp-apollo',
    status: 'active',
  });

  const kavitaHash = await hashPassword('Reception#Kavita2026!');
  insertUser.run({
    id: 'rec-kavita',
    role: 'receptionist',
    name: 'Kavita Sharma',
    email: 'reception@fortis.demo',
    phone: null,
    password_hash: kavitaHash,
    must_change_password: 0,
    hospital_id: 'hosp-fortis',
    status: 'active',
  });

  console.log('\x1b[34m[SEED]\x1b[0m Creating patients & clinical records...');
  const insertPatient = db.prepare(`
    INSERT INTO patients (
      user_id, universal_health_id, age, gender, blood_group,
      allergies, chronic_conditions, implanted_devices,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relation
    ) VALUES (
      @user_id, @universal_health_id, @age, @gender, @blood_group,
      @allergies, @chronic_conditions, @implanted_devices,
      @emergency_contact_name, @emergency_contact_phone, @emergency_contact_relation
    )
  `);

  const insertQueue = db.prepare(`
    INSERT INTO queue_entries (id, op_number, patient_id, doctor_id, hospital_id, status, registered_at, checked_in_at)
    VALUES (@id, @op_number, @patient_id, @doctor_id, @hospital_id, @status, @registered_at, @checked_in_at)
  `);

  const insertRecord = db.prepare(`
    INSERT INTO records (id, patient_id, type, title, hospital_name, doctor_name, vitals, file_path, file_name, created_by, created_at)
    VALUES (@id, @patient_id, @type, @title, @hospital_name, @doctor_name, @vitals, @file_path, @file_name, @created_by, @created_at)
  `);

  const insertPrescription = db.prepare(`
    INSERT INTO prescriptions (id, consultation_id, patient_id, doctor_id, rx_number, diagnosis, medications, advice, follow_up_date)
    VALUES (@id, @consultation_id, @patient_id, @doctor_id, @rx_number, @diagnosis, @medications, @advice, @follow_up_date)
  `);

  // Patient 1: Rahul Mehra
  insertUser.run({
    id: 'pat-rahul',
    role: 'patient',
    name: 'Rahul Mehra',
    email: 'rahul.mehra@demo.in',
    phone: '+91 98765 43210',
    password_hash: null,
    must_change_password: 0,
    hospital_id: null,
    status: 'active',
  });
  insertPatient.run({
    user_id: 'pat-rahul',
    universal_health_id: 'ABHA-2026-9021-4412',
    age: 34,
    gender: 'Male',
    blood_group: 'O+',
    allergies: JSON.stringify([
      { allergen: 'Penicillin', severity: 'CRITICAL', reaction: 'Anaphylactic shock & bronchospasm', identifiedAt: 'Apollo Health City' },
      { allergen: 'Ciprofloxacin', severity: 'HIGH', reaction: 'Severe skin rash & urticaria', identifiedAt: 'Narayana Health' },
    ]),
    chronic_conditions: JSON.stringify(['Essential Hypertension', 'Mild Dyslipidemia']),
    implanted_devices: JSON.stringify(['Coronary Stent (DES) — LAD Artery (2024)']),
    emergency_contact_name: 'Anjali Mehra',
    emergency_contact_phone: '+91 98765 12345',
    emergency_contact_relation: 'Spouse',
  });
  insertQueue.run({
    id: 'queue-rahul-01',
    op_number: 'OP-2026-9021',
    patient_id: 'pat-rahul',
    doctor_id: 'doc-vikram',
    hospital_id: 'hosp-apollo',
    status: 'checked_in',
    registered_at: new Date().toISOString(),
    checked_in_at: new Date().toISOString(),
  });
  insertRecord.run({
    id: 'rec-rahul-01',
    patient_id: 'pat-rahul',
    type: 'prescription',
    title: 'Cardiology Baseline Prescription & ECG Evaluation',
    hospital_name: 'Apollo Health City',
    doctor_name: 'Dr. Vikramaditya Reddy',
    vitals: JSON.stringify({ bloodPressure: '138/88', heartRate: '78', temperature: '98.6', spo2: '99', weight: '76' }),
    file_path: null,
    file_name: null,
    created_by: 'rec-priya',
    created_at: '2026-08-14 10:30:00',
  });
  insertPrescription.run({
    id: 'rx-rahul-01',
    consultation_id: null,
    patient_id: 'pat-rahul',
    doctor_id: 'doc-vikram',
    rx_number: 'RX-2026-0101',
    diagnosis: 'Hypertensive heart disease maintenance',
    medications: JSON.stringify([
      { name: 'Telmisartan', dosage: '40mg', frequency: 'Once Daily', duration: '30 Days', instructions: 'After breakfast' },
      { name: 'Atorvastatin', dosage: '10mg', frequency: 'Once Daily', duration: '30 Days', instructions: 'At bedtime' },
    ]),
    advice: 'Low sodium diet, brisk walking 30 mins daily. Repeat lipid profile in 6 weeks.',
    follow_up_date: '2026-12-01',
  });

  // Patient 2: Sunita Sharma
  insertUser.run({
    id: 'pat-sunita',
    role: 'patient',
    name: 'Sunita Sharma',
    email: 'sunita.sharma@demo.in',
    phone: '+91 98765 43211',
    password_hash: null,
    must_change_password: 0,
    hospital_id: null,
    status: 'active',
  });
  insertPatient.run({
    user_id: 'pat-sunita',
    universal_health_id: 'ABHA-2026-8104-3329',
    age: 42,
    gender: 'Female',
    blood_group: 'B+',
    allergies: JSON.stringify([
      { allergen: 'Aspirin', severity: 'HIGH', reaction: 'Bronchospasm & severe angioedema', identifiedAt: 'AIIMS New Delhi' },
    ]),
    chronic_conditions: JSON.stringify(['Type 2 Diabetes Mellitus', 'Hypothyroidism']),
    implanted_devices: JSON.stringify([]),
    emergency_contact_name: 'Vikram Sharma',
    emergency_contact_phone: '+91 98765 22334',
    emergency_contact_relation: 'Husband',
  });
  insertQueue.run({
    id: 'queue-sunita-01',
    op_number: 'OP-2026-9022',
    patient_id: 'pat-sunita',
    doctor_id: 'doc-shalini',
    hospital_id: 'hosp-apollo',
    status: 'checked_in',
    registered_at: new Date().toISOString(),
    checked_in_at: new Date().toISOString(),
  });

  // Patient 3: Amit Patel
  insertUser.run({
    id: 'pat-amit',
    role: 'patient',
    name: 'Amit Patel',
    email: 'amit.patel@demo.in',
    phone: '+91 98765 43212',
    password_hash: null,
    must_change_password: 0,
    hospital_id: null,
    status: 'active',
  });
  insertPatient.run({
    user_id: 'pat-amit',
    universal_health_id: 'ABHA-2026-7241-1188',
    age: 58,
    gender: 'Male',
    blood_group: 'AB+',
    allergies: JSON.stringify([
      { allergen: 'Codeine', severity: 'HIGH', reaction: 'Severe allergic urticaria and respiratory distress', identifiedAt: 'Fortis Healthcare' },
    ]),
    chronic_conditions: JSON.stringify(['Coronary Artery Disease', 'Hyperlipidemia']),
    implanted_devices: JSON.stringify([]),
    emergency_contact_name: 'Neha Patel',
    emergency_contact_phone: '+91 98765 33445',
    emergency_contact_relation: 'Daughter',
  });
  insertQueue.run({
    id: 'queue-amit-01',
    op_number: 'OP-2026-9023',
    patient_id: 'pat-amit',
    doctor_id: 'doc-aniruddha',
    hospital_id: 'hosp-fortis',
    status: 'checked_in',
    registered_at: new Date().toISOString(),
    checked_in_at: new Date().toISOString(),
  });

  console.log('\x1b[34m[SEED]\x1b[0m Seeding procedure statutory prices catalog...');
  const insertProc = db.prepare(`
    INSERT INTO procedures (id, name, category, description, fair_benchmark_inr, national_cap_inr, avg_stay_days, recovery_days, breakdown, statutory_caps, hospital_tiers)
    VALUES (@id, @name, @category, @description, @fair_benchmark_inr, @national_cap_inr, @avg_stay_days, @recovery_days, @breakdown, @statutory_caps, @hospital_tiers)
  `);

  for (const proc of PROCEDURE_PRICING_DATABASE) {
    insertProc.run({
      id: proc.id,
      name: proc.name,
      category: proc.category,
      description: proc.description,
      fair_benchmark_inr: proc.fairBenchmarkINR,
      national_cap_inr: proc.nationalUpperLimitCapINR,
      avg_stay_days: proc.avgStayDays,
      recovery_days: proc.recoveryDays,
      breakdown: JSON.stringify(proc.breakdown),
      statutory_caps: JSON.stringify(proc.statutoryCaps),
      hospital_tiers: JSON.stringify(proc.hospitalTiers),
    });
  }

  console.log('\x1b[34m[SEED]\x1b[0m Seeding medicine prices catalog...');
  const insertMed = db.prepare(`
    INSERT INTO medicines (id, brand_name, generic_molecule, dosage, pack_size, category, mrp_price, pharmacy_prices, nearby_pharmacies)
    VALUES (@id, @brand_name, @generic_molecule, @dosage, @pack_size, @category, @mrp_price, @pharmacy_prices, @nearby_pharmacies)
  `);

  for (const med of MEDICINE_PRICE_DATABASE) {
    insertMed.run({
      id: med.id,
      brand_name: med.brandName,
      generic_molecule: med.genericMolecule,
      dosage: med.dosage,
      pack_size: med.packSize,
      category: med.category,
      mrp_price: med.mrpMaxRetailINR,
      pharmacy_prices: JSON.stringify(med.pharmacyPrices),
      nearby_pharmacies: JSON.stringify(med.nearbyPharmacies),
    });
  }

  console.log('\n\x1b[32m✔ Local Database Seeded Successfully!\x1b[0m\n');
  printCredentialsTable();
}

export function printCredentialsTable() {
  console.log('='.repeat(92));
  console.log('                       SUSHRIQ LOCAL PLATFORM DEMO CREDENTIALS                       ');
  console.log('='.repeat(92));
  console.log(
    'ROLE'.padEnd(16) +
    'EMAIL / PHONE'.padEnd(28) +
    'PASSWORD / OTP'.padEnd(24) +
    'NOTES'
  );
  console.log('-'.repeat(92));
  console.log('main_admin'.padEnd(16) + 'admin@sushriq.demo'.padEnd(28) + 'Sushriq#Admin2026!'.padEnd(24) + 'System Super Admin');
  console.log('hospital_admin'.padEnd(16) + 'admin@apollo.demo'.padEnd(28) + 'Sushriq#Apollo2026!'.padEnd(24) + 'Apollo Health City');
  console.log('hospital_admin'.padEnd(16) + 'admin@fortis.demo'.padEnd(28) + 'Sushriq#Fortis2026!'.padEnd(24) + 'Fortis Healthcare');
  console.log('doctor'.padEnd(16) + 'dr.vikram@apollo.demo'.padEnd(28) + 'Doctor#Vikram2026!'.padEnd(24) + 'Cardiology (Online)');
  console.log('doctor'.padEnd(16) + 'dr.shalini@apollo.demo'.padEnd(28) + 'Doctor#Shalini2026!'.padEnd(24) + 'Pediatrics (Online)');
  console.log('doctor'.padEnd(16) + 'dr.aniruddha@fortis.demo'.padEnd(28) + 'Doctor#Aniruddha2026!'.padEnd(24) + 'Oncology (Online)');
  console.log('doctor'.padEnd(16) + 'dr.meera@fortis.demo'.padEnd(28) + 'Doctor#Meera2026!'.padEnd(24) + 'Rheumatology (Offline)');
  console.log('receptionist'.padEnd(16) + 'reception@apollo.demo'.padEnd(28) + 'Reception#Priya2026!'.padEnd(24) + 'Apollo Front Desk');
  console.log('receptionist'.padEnd(16) + 'reception@fortis.demo'.padEnd(28) + 'Reception#Kavita2026!'.padEnd(24) + 'Fortis Front Desk');
  console.log('patient'.padEnd(16) + '9876543210'.padEnd(28) + 'Dev OTP shown in UI'.padEnd(24) + 'Rahul Mehra (O+)');
  console.log('patient'.padEnd(16) + '9876543211'.padEnd(28) + 'Dev OTP shown in UI'.padEnd(24) + 'Sunita Sharma (B+)');
  console.log('patient'.padEnd(16) + '9876543212'.padEnd(28) + 'Dev OTP shown in UI'.padEnd(24) + 'Amit Patel (AB+)');
  console.log('='.repeat(92));
}

// Direct execution via CLI
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
