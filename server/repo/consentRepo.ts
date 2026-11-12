import { db } from '../db.js';

export interface ConsentRow {
  id: string;
  patient_id: string;
  doctor_id: string;
  consultation_id: string | null;
  scope: string;
  granted_at: string;
  expires_at: string;
  is_revoked: number;
}

export const consentRepo = {
  create(consent: Omit<ConsentRow, 'granted_at' | 'is_revoked'>): void {
    db.prepare(`
      INSERT INTO consents (id, patient_id, doctor_id, consultation_id, scope, expires_at, is_revoked)
      VALUES (@id, @patient_id, @doctor_id, @consultation_id, @scope, @expires_at, 0)
    `).run(consent);
  },

  hasActiveConsent(patientId: string, doctorId: string, consultationId?: string): boolean {
    const now = new Date().toISOString();
    let query = `
      SELECT id FROM consents
      WHERE patient_id = ? AND doctor_id = ? AND is_revoked = 0 AND expires_at > ?
    `;
    const params: any[] = [patientId, doctorId, now];

    if (consultationId) {
      query += ' AND consultation_id = ?';
      params.push(consultationId);
    }

    const row = db.prepare(query).get(...params);
    return !!row;
  },

  revokeForConsultation(consultationId: string): void {
    db.prepare('UPDATE consents SET is_revoked = 1 WHERE consultation_id = ?').run(consultationId);
  },
};
