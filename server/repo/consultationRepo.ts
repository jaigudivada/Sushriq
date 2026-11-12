import { db } from '../db.js';

export interface ConsultationRow {
  id: string;
  patient_id: string;
  doctor_id: string;
  status: 'requested' | 'accepted' | 'declined' | 'in_call' | 'ended' | 'timeout';
  requested_at: string;
  accepted_at: string | null;
  ended_at: string | null;
  duration_seconds: number;
  notes: string;
}

export interface ConsultationDetailed extends ConsultationRow {
  patient_name: string;
  patient_phone: string | null;
  patient_age: number;
  patient_gender: string;
  patient_blood_group: string;
  doctor_name: string;
  doctor_specialty: string;
  doctor_hospital: string;
}

export const consultationRepo = {
  create(consultation: Omit<ConsultationRow, 'requested_at' | 'accepted_at' | 'ended_at' | 'duration_seconds' | 'notes'>): void {
    db.prepare(`
      INSERT INTO consultations (id, patient_id, doctor_id, status)
      VALUES (@id, @patient_id, @doctor_id, @status)
    `).run(consultation);
  },

  findById(id: string): ConsultationDetailed | undefined {
    return db.prepare(`
      SELECT c.*,
             pat.name as patient_name, pat.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, d.specialty as doctor_specialty, d.hospital_affiliation as doctor_hospital
      FROM consultations c
      JOIN users pat ON pat.id = c.patient_id
      JOIN patients p ON p.user_id = c.patient_id
      JOIN users doc ON doc.id = c.doctor_id
      JOIN doctors d ON d.user_id = c.doctor_id
      WHERE c.id = ?
    `).get(id) as ConsultationDetailed | undefined;
  },

  findActiveForDoctor(doctorId: string): ConsultationDetailed | undefined {
    return db.prepare(`
      SELECT c.*,
             pat.name as patient_name, pat.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, d.specialty as doctor_specialty, d.hospital_affiliation as doctor_hospital
      FROM consultations c
      JOIN users pat ON pat.id = c.patient_id
      JOIN patients p ON p.user_id = c.patient_id
      JOIN users doc ON doc.id = c.doctor_id
      JOIN doctors d ON d.user_id = c.doctor_id
      WHERE c.doctor_id = ? AND c.status IN ('requested', 'accepted', 'in_call')
      ORDER BY c.requested_at DESC
      LIMIT 1
    `).get(doctorId) as ConsultationDetailed | undefined;
  },

  findActiveForPatient(patientId: string): ConsultationDetailed | undefined {
    return db.prepare(`
      SELECT c.*,
             pat.name as patient_name, pat.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, d.specialty as doctor_specialty, d.hospital_affiliation as doctor_hospital
      FROM consultations c
      JOIN users pat ON pat.id = c.patient_id
      JOIN patients p ON p.user_id = c.patient_id
      JOIN users doc ON doc.id = c.doctor_id
      JOIN doctors d ON d.user_id = c.doctor_id
      WHERE c.patient_id = ? AND c.status IN ('requested', 'accepted', 'in_call')
      ORDER BY c.requested_at DESC
      LIMIT 1
    `).get(patientId) as ConsultationDetailed | undefined;
  },

  setStatus(id: string, status: ConsultationRow['status']): void {
    const now = new Date().toISOString();
    if (status === 'accepted') {
      db.prepare('UPDATE consultations SET status = ?, accepted_at = ? WHERE id = ?').run(status, now, id);
    } else if (status === 'ended') {
      const row = db.prepare('SELECT accepted_at FROM consultations WHERE id = ?').get(id) as { accepted_at: string | null } | undefined;
      let duration = 0;
      if (row?.accepted_at) {
        duration = Math.max(0, Math.floor((Date.now() - new Date(row.accepted_at).getTime()) / 1000));
      }
      db.prepare('UPDATE consultations SET status = ?, ended_at = ?, duration_seconds = ? WHERE id = ?').run(status, now, duration, id);
    } else {
      db.prepare('UPDATE consultations SET status = ? WHERE id = ?').run(status, id);
    }
  },

  setNotes(id: string, notes: string): void {
    db.prepare('UPDATE consultations SET notes = ? WHERE id = ?').run(notes, id);
  },
};
