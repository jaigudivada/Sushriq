import { db } from '../db.js';

export interface RecordRow {
  id: string;
  patient_id: string;
  type: 'prescription' | 'lab_report' | 'imaging_report' | 'discharge_summary' | 'external_doc';
  title: string;
  hospital_name: string;
  doctor_name: string;
  vitals: string; // JSON object: { bloodPressure, heartRate, temperature, spo2, weight }
  file_path: string | null;
  file_name: string | null;
  created_by: string | null;
  created_at: string;
}

export const recordRepo = {
  create(record: Omit<RecordRow, 'created_at'>): void {
    db.prepare(`
      INSERT INTO records (id, patient_id, type, title, hospital_name, doctor_name, vitals, file_path, file_name, created_by)
      VALUES (@id, @patient_id, @type, @title, @hospital_name, @doctor_name, @vitals, @file_path, @file_name, @created_by)
    `).run(record);
  },

  findById(id: string): RecordRow | undefined {
    return db.prepare('SELECT * FROM records WHERE id = ?').get(id) as RecordRow | undefined;
  },

  findByPatient(patientId: string): RecordRow[] {
    return db.prepare(`
      SELECT * FROM records WHERE patient_id = ? ORDER BY created_at DESC
    `).all(patientId) as RecordRow[];
  },

  delete(id: string): void {
    db.prepare('DELETE FROM records WHERE id = ?').run(id);
  },
};
