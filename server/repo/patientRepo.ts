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
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE REPLACE(REPLACE(u.phone, ' ', ''), '-', '') LIKE ?
    `).get(`%${cleanPhone}`) as PatientFullProfile | undefined;
  },

  findByUniversalHealthId(healthId: string): PatientFullProfile | undefined {
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE LOWER(p.universal_health_id) = LOWER(?)
    `).get(healthId) as PatientFullProfile | undefined;
  },

  search(term: string): PatientFullProfile[] {
    const clean = `%${term.trim()}%`;
    return db.prepare(`
      SELECT p.*, u.name, u.phone, u.email, u.status, u.created_at
      FROM patients p
      JOIN users u ON u.id = p.user_id
      WHERE u.name LIKE ? OR u.phone LIKE ? OR p.universal_health_id LIKE ?
      LIMIT 20
    `).all(clean, clean, clean) as PatientFullProfile[];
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
