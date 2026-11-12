import { db } from '../db.js';

export interface PrescriptionRow {
  id: string;
  consultation_id: string | null;
  patient_id: string;
  doctor_id: string;
  rx_number: string;
  diagnosis: string;
  medications: string; // JSON array: [{ name, dosage, frequency, duration, instructions }]
  advice: string;
  follow_up_date: string | null;
  created_at: string;
}

export interface PrescriptionDetailed extends PrescriptionRow {
  doctor_name: string;
  doctor_specialty: string;
  doctor_hospital: string;
}

export const prescriptionRepo = {
  create(prescription: Omit<PrescriptionRow, 'created_at'>): void {
    db.prepare(`
      INSERT INTO prescriptions (id, consultation_id, patient_id, doctor_id, rx_number, diagnosis, medications, advice, follow_up_date)
      VALUES (@id, @consultation_id, @patient_id, @doctor_id, @rx_number, @diagnosis, @medications, @advice, @follow_up_date)
    `).run(prescription);
  },

  findById(id: string): PrescriptionDetailed | undefined {
    return db.prepare(`
      SELECT p.*, doc.name as doctor_name, d.specialty as doctor_specialty, d.hospital_affiliation as doctor_hospital
      FROM prescriptions p
      JOIN users doc ON doc.id = p.doctor_id
      JOIN doctors d ON d.user_id = p.doctor_id
      WHERE p.id = ?
    `).get(id) as PrescriptionDetailed | undefined;
  },

  findByPatient(patientId: string): PrescriptionDetailed[] {
    return db.prepare(`
      SELECT p.*, doc.name as doctor_name, d.specialty as doctor_specialty, d.hospital_affiliation as doctor_hospital
      FROM prescriptions p
      JOIN users doc ON doc.id = p.doctor_id
      JOIN doctors d ON d.user_id = p.doctor_id
      WHERE p.patient_id = ?
      ORDER BY p.created_at DESC
    `).all(patientId) as PrescriptionDetailed[];
  },

  generateNextRxNumber(): string {
    const year = new Date().getFullYear();
    const countRow = db.prepare(`
      SELECT COUNT(*) as count FROM prescriptions WHERE rx_number LIKE ?
    `).get(`RX-${year}-%`) as { count: number };
    const nextSeq = (countRow.count + 1).toString().padStart(4, '0');
    return `RX-${year}-${nextSeq}`;
  },
};
