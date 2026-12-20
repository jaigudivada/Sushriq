import { db } from '../db.js';

export interface QueueEntryRow {
  id: string;
  op_number: string;
  patient_id: string;
  doctor_id: string | null;
  hospital_id: string;
  status: 'registered' | 'checked_in' | 'consulted' | 'admitted' | 'completed' | 'cancelled';
  registered_at: string;
  checked_in_at: string | null;
  consulted_at: string | null;
}

export interface QueueEntryDetailed extends QueueEntryRow {
  patient_name: string;
  patient_phone: string | null;
  patient_age: number;
  patient_gender: string;
  patient_blood_group: string;
  doctor_name: string | null;
  hospital_name: string;
}

export const queueRepo = {
  create(entry: Omit<QueueEntryRow, 'registered_at' | 'checked_in_at' | 'consulted_at'>): void {
    db.prepare(`
      INSERT INTO queue_entries (id, op_number, patient_id, doctor_id, hospital_id, status)
      VALUES (@id, @op_number, @patient_id, @doctor_id, @hospital_id, @status)
    `).run(entry);
  },

  findById(id: string): QueueEntryDetailed | undefined {
    return db.prepare(`
      SELECT q.*, u.name as patient_name, u.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, h.name as hospital_name
      FROM queue_entries q
      JOIN users u ON u.id = q.patient_id
      JOIN patients p ON p.user_id = q.patient_id
      JOIN hospitals h ON h.id = q.hospital_id
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE q.id = ?
    `).get(id) as QueueEntryDetailed | undefined;
  },

  findByOpNumber(opNumber: string): QueueEntryDetailed | undefined {
    return db.prepare(`
      SELECT q.*, u.name as patient_name, u.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, h.name as hospital_name
      FROM queue_entries q
      JOIN users u ON u.id = q.patient_id
      JOIN patients p ON p.user_id = q.patient_id
      JOIN hospitals h ON h.id = q.hospital_id
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE LOWER(q.op_number) = LOWER(?)
    `).get(opNumber) as QueueEntryDetailed | undefined;
  },

  findActiveByPatient(patientId: string): QueueEntryDetailed | undefined {
    return db.prepare(`
      SELECT q.*, u.name as patient_name, u.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, h.name as hospital_name
      FROM queue_entries q
      JOIN users u ON u.id = q.patient_id
      JOIN patients p ON p.user_id = q.patient_id
      JOIN hospitals h ON h.id = q.hospital_id
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE q.patient_id = ? AND q.status IN ('registered', 'checked_in')
      ORDER BY q.registered_at DESC
      LIMIT 1
    `).get(patientId) as QueueEntryDetailed | undefined;
  },

  findByHospital(hospitalId: string, limit = 50): QueueEntryDetailed[] {
    return db.prepare(`
      SELECT q.*, u.name as patient_name, u.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, h.name as hospital_name
      FROM queue_entries q
      JOIN users u ON u.id = q.patient_id
      JOIN patients p ON p.user_id = q.patient_id
      JOIN hospitals h ON h.id = q.hospital_id
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE q.hospital_id = ?
      ORDER BY q.registered_at DESC
      LIMIT ?
    `).all(hospitalId, limit) as QueueEntryDetailed[];
  },

  findDoctorQueue(hospitalId: string, doctorId: string): QueueEntryDetailed[] {
    return db.prepare(`
      SELECT q.*, u.name as patient_name, u.phone as patient_phone,
             p.age as patient_age, p.gender as patient_gender, p.blood_group as patient_blood_group,
             doc.name as doctor_name, h.name as hospital_name
      FROM queue_entries q
      JOIN users u ON u.id = q.patient_id
      JOIN patients p ON p.user_id = q.patient_id
      JOIN hospitals h ON h.id = q.hospital_id
      LEFT JOIN users doc ON doc.id = q.doctor_id
      WHERE q.hospital_id = ? AND q.doctor_id = ? AND q.status = 'checked_in'
      ORDER BY q.registered_at ASC
    `).all(hospitalId, doctorId) as QueueEntryDetailed[];
  },

  updateStatus(id: string, status: QueueEntryRow['status']): void {
    const now = new Date().toISOString();
    if (status === 'checked_in') {
      db.prepare('UPDATE queue_entries SET status = ?, checked_in_at = ? WHERE id = ?').run(status, now, id);
    } else if (status === 'consulted') {
      db.prepare('UPDATE queue_entries SET status = ?, consulted_at = ? WHERE id = ?').run(status, now, id);
    } else {
      db.prepare('UPDATE queue_entries SET status = ? WHERE id = ?').run(status, id);
    }
  },

  generateNextOpNumber(hospitalCode: string): string {
    const year = new Date().getFullYear();
    const prefix = `OP-${year}-`;
    const rows = db.prepare(`
      SELECT op_number FROM queue_entries
      WHERE op_number LIKE ?
    `).all(`${prefix}%`) as Array<{ op_number: string }>;

    const existing = new Set<string>();
    let maxSeq = 1000;
    for (const row of rows) {
      const upper = String(row.op_number || '').trim().toUpperCase();
      existing.add(upper);
      if (upper.startsWith(prefix)) {
        const tail = upper.slice(prefix.length);
        if (/^\d+$/.test(tail)) {
          const num = parseInt(tail, 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
    }

    let seq = maxSeq + 1;
    let candidate = `${prefix}${seq.toString().padStart(4, '0')}`;
    while (existing.has(candidate.toUpperCase())) {
      seq += 1;
      candidate = `${prefix}${seq.toString().padStart(4, '0')}`;
    }
    return candidate;
  },
};
