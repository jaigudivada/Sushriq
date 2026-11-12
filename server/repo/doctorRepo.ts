import { db } from '../db.js';

export interface DoctorRow {
  user_id: string;
  specialty: string;
  qualifications: string;
  hospital_affiliation: string;
  city: string;
  years_exp: number;
  consult_fee: number;
  tele_enabled: number;
  is_available: number;
  is_online: number;
  bio: string;
}

export interface DoctorFullProfile extends DoctorRow {
  name: string;
  email: string | null;
  phone: string | null;
  hospital_id: string | null;
  status: 'active' | 'inactive';
}

export const doctorRepo = {
  findById(userId: string): DoctorRow | undefined {
    return db.prepare('SELECT * FROM doctors WHERE user_id = ?').get(userId) as DoctorRow | undefined;
  },

  findFullProfile(userId: string): DoctorFullProfile | undefined {
    return db.prepare(`
      SELECT d.*, u.name, u.email, u.phone, u.hospital_id, u.status
      FROM doctors d
      JOIN users u ON u.id = d.user_id
      WHERE d.user_id = ?
    `).get(userId) as DoctorFullProfile | undefined;
  },

  findTeleDoctors(city?: string, specialty?: string): DoctorFullProfile[] {
    let query = `
      SELECT d.*, u.name, u.email, u.phone, u.hospital_id, u.status
      FROM doctors d
      JOIN users u ON u.id = d.user_id
      WHERE d.tele_enabled = 1 AND u.status = 'active'
    `;
    const params: any[] = [];

    if (city && city !== 'All cities') {
      query += ' AND LOWER(d.city) = LOWER(?)';
      params.push(city);
    }
    if (specialty && specialty !== 'All specialties') {
      query += ' AND LOWER(d.specialty) = LOWER(?)';
      params.push(specialty);
    }

    query += ' ORDER BY d.is_online DESC, d.years_exp DESC';
    return db.prepare(query).all(...params) as DoctorFullProfile[];
  },

  findByHospital(hospitalId: string): DoctorFullProfile[] {
    return db.prepare(`
      SELECT d.*, u.name, u.email, u.phone, u.hospital_id, u.status
      FROM doctors d
      JOIN users u ON u.id = d.user_id
      WHERE u.hospital_id = ?
      ORDER BY u.name ASC
    `).all(hospitalId) as DoctorFullProfile[];
  },

  create(doctor: DoctorRow): void {
    db.prepare(`
      INSERT INTO doctors (user_id, specialty, qualifications, hospital_affiliation, city, years_exp, consult_fee, tele_enabled, is_available, is_online, bio)
      VALUES (@user_id, @specialty, @qualifications, @hospital_affiliation, @city, @years_exp, @consult_fee, @tele_enabled, @is_available, @is_online, @bio)
    `).run(doctor);
  },

  setPresence(userId: string, isOnline: boolean): void {
    db.prepare('UPDATE doctors SET is_online = ? WHERE user_id = ?').run(isOnline ? 1 : 0, userId);
  },

  setAvailability(userId: string, isAvailable: boolean): void {
    db.prepare('UPDATE doctors SET is_available = ? WHERE user_id = ?').run(isAvailable ? 1 : 0, userId);
  },

  updateProfile(userId: string, data: Partial<Omit<DoctorRow, 'user_id'>>): void {
    const fields = Object.keys(data);
    if (fields.length === 0) return;
    const setClause = fields.map((f) => `${f} = @${f}`).join(', ');
    db.prepare(`UPDATE doctors SET ${setClause} WHERE user_id = @user_id`).run({ ...data, user_id: userId });
  },
};
