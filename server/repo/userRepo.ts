import { db } from '../db.js';

export interface UserRow {
  id: string;
  role: 'patient' | 'doctor' | 'receptionist' | 'hospital_admin' | 'main_admin' | 'admin';
  name: string;
  email: string | null;
  phone: string | null;
  password_hash: string | null;
  must_change_password: number;
  hospital_id: string | null;
  status: 'active' | 'inactive';
  created_at: string;
}

export const userRepo = {
  findById(id: string): UserRow | undefined {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  },

  findByEmail(email: string): UserRow | undefined {
    return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email) as UserRow | undefined;
  },

  findByPhone(phone: string): UserRow | undefined {
    const raw = String(phone || '').trim();
    if (!raw || /[a-z]/i.test(raw)) return undefined;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10) return undefined;
    const cleanPhone = digits.slice(-10);
    return db
      .prepare(
        "SELECT * FROM users WHERE phone IS NOT NULL AND phone NOT LIKE 'UNVERIFIED-%' AND SUBSTR(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), -10) = ?"
      )
      .get(cleanPhone) as UserRow | undefined;
  },

  create(user: Omit<UserRow, 'created_at'>): void {
    db.prepare(`
      INSERT INTO users (id, role, name, email, phone, password_hash, must_change_password, hospital_id, status)
      VALUES (@id, @role, @name, @email, @phone, @password_hash, @must_change_password, @hospital_id, @status)
    `).run(user);
  },

  updatePassword(userId: string, passwordHash: string): void {
    db.prepare(`
      UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?
    `).run(passwordHash, userId);
  },

  updateProfile(userId: string, name: string, email?: string): void {
    if (email) {
      db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(name, email, userId);
    } else {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, userId);
    }
  },

  updatePhone(userId: string, phone: string): void {
    db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, userId);
  },

  setStatus(userId: string, status: 'active' | 'inactive'): void {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, userId);
  },

  findStaffByHospital(hospitalId: string): UserRow[] {
    return db.prepare(`
      SELECT * FROM users
      WHERE hospital_id = ? AND role IN ('doctor', 'receptionist')
      ORDER BY name ASC
    `).all(hospitalId) as UserRow[];
  },

  findHospitalAdmins(hospitalId?: string): UserRow[] {
    if (hospitalId) {
      return db.prepare(`
        SELECT * FROM users WHERE hospital_id = ? AND role IN ('hospital_admin', 'admin') ORDER BY name ASC
      `).all(hospitalId) as UserRow[];
    }
    return db.prepare(`
      SELECT * FROM users WHERE role IN ('hospital_admin', 'admin') ORDER BY name ASC
    `).all() as UserRow[];
  },

  delete(id: string): void {
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  },
};
