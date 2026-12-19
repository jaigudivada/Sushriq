import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'sushriq.db');
export const db = new Database(dbPath);

// Enable WAL mode and foreign keys for high performance and integrity
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    -- 1. Hospitals
    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      departments TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. Users (Authentication & Identity for all roles)
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'receptionist', 'hospital_admin', 'main_admin', 'admin')),
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      hospital_id TEXT REFERENCES hospitals(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. Sessions (HttpOnly Cookie-based Authentication Sessions)
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 4. OTPs (Local 6-digit patient verification codes)
    CREATE TABLE IF NOT EXISTS otps (
      phone TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. Doctors (Clinical attributes, tele-consultation settings, presence)
    CREATE TABLE IF NOT EXISTS doctors (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      specialty TEXT NOT NULL,
      qualifications TEXT NOT NULL,
      hospital_affiliation TEXT NOT NULL,
      city TEXT NOT NULL,
      years_exp INTEGER NOT NULL DEFAULT 5,
      consult_fee REAL NOT NULL DEFAULT 800,
      tele_enabled INTEGER NOT NULL DEFAULT 1,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_online INTEGER NOT NULL DEFAULT 0,
      bio TEXT DEFAULT ''
    );

    -- 6. Patients (Demographics & Emergency Clinical Profile)
    CREATE TABLE IF NOT EXISTS patients (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      universal_health_id TEXT NOT NULL UNIQUE,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      allergies TEXT NOT NULL DEFAULT '[]',
      chronic_conditions TEXT NOT NULL DEFAULT '[]',
      implanted_devices TEXT NOT NULL DEFAULT '[]',
      emergency_contact_name TEXT NOT NULL,
      emergency_contact_phone TEXT NOT NULL,
      emergency_contact_relation TEXT NOT NULL
    );

    -- 7. OPD Queue Entries (Hospital Check-In & Physical Visits)
    CREATE TABLE IF NOT EXISTS queue_entries (
      id TEXT PRIMARY KEY,
      op_number TEXT NOT NULL UNIQUE,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      hospital_id TEXT NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered', 'checked_in', 'consulted', 'admitted', 'completed', 'cancelled')),
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      checked_in_at TEXT,
      consulted_at TEXT
    );

    -- 8. Clinical Records (Prescriptions, Lab Reports, Scans, Discharge Summaries)
    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('prescription', 'lab_report', 'imaging_report', 'discharge_summary', 'external_doc')),
      title TEXT NOT NULL,
      hospital_name TEXT DEFAULT '',
      doctor_name TEXT DEFAULT '',
      vitals TEXT DEFAULT '{}',
      file_path TEXT,
      file_name TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 9. Consultations (Tele-Clinic Video/Audio Sessions)
    CREATE TABLE IF NOT EXISTS consultations (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested', 'accepted', 'declined', 'in_call', 'ended', 'timeout')),
      requested_at TEXT NOT NULL DEFAULT (datetime('now')),
      accepted_at TEXT,
      ended_at TEXT,
      duration_seconds INTEGER DEFAULT 0,
      notes TEXT DEFAULT ''
    );

    -- 10. Consultation Messages (Live In-Call Chat)
    CREATE TABLE IF NOT EXISTS consultation_messages (
      id TEXT PRIMARY KEY,
      consultation_id TEXT NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 11. Consents (Patient Data Sharing Authorization for Consultations)
    CREATE TABLE IF NOT EXISTS consents (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      consultation_id TEXT REFERENCES consultations(id) ON DELETE CASCADE,
      scope TEXT NOT NULL DEFAULT 'summary_and_prescriptions',
      granted_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      is_revoked INTEGER NOT NULL DEFAULT 0
    );

    -- 12. Prescriptions (Post-Consultation Generated e-Prescriptions)
    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      consultation_id TEXT REFERENCES consultations(id) ON DELETE SET NULL,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rx_number TEXT NOT NULL UNIQUE,
      diagnosis TEXT NOT NULL,
      medications TEXT NOT NULL DEFAULT '[]',
      advice TEXT DEFAULT '',
      follow_up_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 13. Medicines (Transparent Price Catalog)
    CREATE TABLE IF NOT EXISTS medicines (
      id TEXT PRIMARY KEY,
      brand_name TEXT NOT NULL,
      generic_molecule TEXT NOT NULL,
      dosage TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      category TEXT NOT NULL,
      mrp_price REAL NOT NULL,
      pharmacy_prices TEXT NOT NULL DEFAULT '[]',
      nearby_pharmacies TEXT NOT NULL DEFAULT '[]'
    );

    -- 14. Procedures (Statutory Price Benchmarks & Caps)
    CREATE TABLE IF NOT EXISTS procedures (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      fair_benchmark_inr REAL NOT NULL,
      national_cap_inr REAL NOT NULL,
      avg_stay_days INTEGER NOT NULL DEFAULT 2,
      recovery_days INTEGER NOT NULL DEFAULT 14,
      breakdown TEXT NOT NULL DEFAULT '{}',
      statutory_caps TEXT NOT NULL DEFAULT '[]',
      hospital_tiers TEXT NOT NULL DEFAULT '[]'
    );

    -- 15. Audit Log (HIPAA / Clinical Compliance Access Trail)
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_resource TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 16. Blood Donors
    CREATE TABLE IF NOT EXISTS blood_donors (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      city TEXT NOT NULL,
      phone TEXT NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 17. Blood Requests
    CREATE TABLE IF NOT EXISTS blood_requests (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      requester_name TEXT NOT NULL,
      requester_phone TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      target_name TEXT NOT NULL,
      target_user_id TEXT,
      donor_phone TEXT,
      city TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      units_needed INTEGER NOT NULL DEFAULT 1,
      urgency TEXT NOT NULL DEFAULT 'urgent',
      hospital_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 18. Ambulance Fleet Units
    CREATE TABLE IF NOT EXISTS ambulance_units (
      id TEXT PRIMARY KEY,
      provider_user_id TEXT NOT NULL,
      operator_type TEXT NOT NULL DEFAULT 'private',
      name TEXT NOT NULL,
      operator_name TEXT NOT NULL,
      base_city TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      supports_inter_city INTEGER NOT NULL DEFAULT 1,
      base_fare REAL NOT NULL DEFAULT 2000,
      per_km_rate REAL NOT NULL DEFAULT 35,
      phone TEXT NOT NULL,
      available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 19. Ambulance Dispatch Requests
    CREATE TABLE IF NOT EXISTS ambulance_requests (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      requester_name TEXT NOT NULL,
      requester_phone TEXT NOT NULL,
      ambulance_id TEXT NOT NULL,
      ambulance_name TEXT NOT NULL,
      pickup_city TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      destination_city TEXT NOT NULL,
      destination_hospital TEXT NOT NULL,
      is_inter_city INTEGER NOT NULL DEFAULT 0,
      estimated_km INTEGER NOT NULL DEFAULT 10,
      estimated_fare REAL NOT NULL DEFAULT 1000,
      status TEXT NOT NULL DEFAULT 'dispatched',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 20. Video Call History
    CREATE TABLE IF NOT EXISTS call_history (
      id TEXT PRIMARY KEY,
      consultation_id TEXT NOT NULL UNIQUE,
      patient_id TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      started_at TEXT NOT NULL,
      accepted_at TEXT,
      ended_at TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'missed',
      prescription_json TEXT
    );

    -- 21. NPPA Ceiling Prices (from data/reference/nppa_ceiling_prices.csv)
    CREATE TABLE IF NOT EXISTS nppa_ceiling_prices (
      formulation_key TEXT PRIMARY KEY,
      formulation TEXT NOT NULL,
      salt_composition TEXT NOT NULL,
      strength TEXT NOT NULL,
      dosage_form TEXT NOT NULL,
      unit TEXT NOT NULL,
      ceiling_price REAL NOT NULL,
      order_notification TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      version TEXT NOT NULL,
      license TEXT NOT NULL
    );

    -- 22. CGHS / PM-JAY Rates (from data/reference/cghs_pmjay_rates.csv)
    CREATE TABLE IF NOT EXISTS cghs_pmjay_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      procedure_name TEXT NOT NULL,
      code TEXT NOT NULL,
      rate REAL NOT NULL,
      scheme TEXT NOT NULL CHECK(scheme IN ('CGHS', 'PM-JAY')),
      tier_or_nabh_status TEXT NOT NULL,
      version TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      license TEXT NOT NULL
    );

    -- 23. Brand -> Salt Map (from data/reference/brand_salt_map.csv)
    CREATE TABLE IF NOT EXISTS brand_salt_map (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      formulation_key TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      salt_composition TEXT NOT NULL,
      strength TEXT NOT NULL,
      dosage_form TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      mrp REAL NOT NULL,
      effective_date TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      version TEXT NOT NULL,
      license TEXT NOT NULL
    );

    -- 24. Jan Aushadhi Products (from data/reference/jan_aushadhi_products.csv)
    CREATE TABLE IF NOT EXISTS jan_aushadhi_products (
      product_code TEXT PRIMARY KEY,
      formulation_key TEXT NOT NULL,
      product_name TEXT NOT NULL,
      salt_composition TEXT NOT NULL,
      strength TEXT NOT NULL,
      dosage_form TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      price_mrp REAL NOT NULL,
      effective_date TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      version TEXT NOT NULL,
      license TEXT NOT NULL
    );

    -- 25. Drug Salt Interactions (from data/reference/interactions.csv)
    CREATE TABLE IF NOT EXISTS interactions (
      pair_key TEXT PRIMARY KEY,
      drugA_salt TEXT NOT NULL,
      drugB_salt TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('major', 'moderate', 'minor')),
      effect TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      source TEXT NOT NULL,
      source_url TEXT NOT NULL,
      version TEXT NOT NULL,
      license TEXT NOT NULL
    );

    -- 26. Reference Import Metadata
    CREATE TABLE IF NOT EXISTS reference_metadata (
      dataset TEXT PRIMARY KEY,
      row_count INTEGER NOT NULL DEFAULT 0,
      source_names TEXT NOT NULL DEFAULT '[]',
      versions TEXT NOT NULL DEFAULT '[]',
      latest_effective_date TEXT,
      imported_at TEXT NOT NULL
    );

    -- Normalized uniqueness indexes to prevent duplicate ABHA or mobile values
    -- (ignores spaces, hyphens, case for ABHA; ignores formatting and +91 prefix for mobile)
    CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_abha_norm
      ON patients (REPLACE(REPLACE(LOWER(universal_health_id), ' ', ''), '-', ''));
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_norm
      ON users (SUBSTR(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), -10))
      WHERE phone IS NOT NULL AND phone NOT LIKE 'UNVERIFIED-%';
  `);
}
