import { db } from '../db.js';

export interface PatientRow {
  user_id: string;
  universal_health_id: string;
  age: number;
  gender: string;
  blood_group: string;
  allergies: string; // JSON array of string | { allergen, severity, reaction, identifiedAt }
  chronic_conditions: string; // JSON array
  implanted_devices: string; // JSON array
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relation: string;
}

export interface PatientFullProfile extends PatientRow {
  name: string;
  phone: string | null;
  email: string | null;
  status: 'active' | 'inactive';
  created_at: string;
}

export const patientRepo = {
  findById(userId: string): PatientFullProfile | undefined {
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE p.user_id = ?
    `).get(userId) as PatientFullProfile | undefined;
  },

  findByPhone(phone: string): PatientFullProfile | undefined {
    const raw = String(phone || '').trim();
    if (!raw || /[a-z]/i.test(raw)) return undefined;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10) return undefined;
    const cleanPhone = digits.slice(-10);
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE u.phone IS NOT NULL
        AND u.phone NOT LIKE 'UNVERIFIED-%'
        AND SUBSTR(REPLACE(REPLACE(REPLACE(u.phone, ' ', ''), '-', ''), '+', ''), -10) = ?
    `).get(cleanPhone) as PatientFullProfile | undefined;
  },

  findByUniversalHealthId(healthId: string): PatientFullProfile | undefined {
    const norm = String(healthId || '').trim().replace(/[\s-]+/g, '').toLowerCase();
    if (!norm) return undefined;
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE REPLACE(REPLACE(LOWER(p.universal_health_id), ' ', ''), '-', '') = ?
    `).get(norm) as PatientFullProfile | undefined;
  },

  findLastVisit(userId: string): { lastVisit: string | null; assignedDoctor: string | null } {
    const row = db.prepare(`
      SELECT q.registered_at, doc.name as doctor_name
      FROM queue_entries q
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE q.patient_id = ?
      ORDER BY q.registered_at DESC
      LIMIT 1
    `).get(userId) as { registered_at: string; doctor_name: string | null } | undefined;
    return {
      lastVisit: row?.registered_at || null,
      assignedDoctor: row?.doctor_name || null,
    };
  },

  search(term: string): PatientFullProfile[] {
    const trimmed = term.trim();
    const norm = trimmed.replace(/[\s-]+/g, '').toLowerCase();
    const likeTerm = `%${trimmed}%`;
    const likeNorm = `%${norm}%`;
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE u.name LIKE ?
         OR REPLACE(REPLACE(REPLACE(COALESCE(u.phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?
         OR REPLACE(REPLACE(LOWER(p.universal_health_id), ' ', ''), '-', '') LIKE ?
      LIMIT 20
    `).all(likeTerm, likeNorm, likeNorm) as PatientFullProfile[];
  },

  create(patient: PatientRow): void {
    db.prepare(`
      INSERT INTO patients (
        user_id, universal_health_id, age, gender, blood_group,
        allergies, chronic_conditions, implanted_devices,
        emergency_contact_name, emergency_contact_phone, emergency_contact_relation
      ) VALUES (
        @user_id, @universal_health_id, @age, @gender, @blood_group,
        @allergies, @chronic_conditions, @implanted_devices,
        @emergency_contact_name, @emergency_contact_phone, @emergency_contact_relation
      )
    `).run(patient);
  },

  updateProfile(userId: string, data: Partial<Omit<PatientRow, 'user_id' | 'universal_health_id'>>): void {
    const fields = Object.keys(data);
    if (fields.length === 0) return;
    const setClause = fields.map((f) => `${f} = @${f}`).join(', ');
    db.prepare(`UPDATE patients SET ${setClause} WHERE user_id = @user_id`).run({ ...data, user_id: userId });
  },
};
