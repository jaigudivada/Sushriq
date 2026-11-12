import { db } from '../db.js';

export interface SessionRow {
  id: string;
  user_id: string;
  role: string;
  expires_at: string;
  created_at: string;
}

export interface SessionWithUser extends SessionRow {
  name: string;
  email: string | null;
  phone: string | null;
  hospital_id: string | null;
  must_change_password: number;
}

export const sessionRepo = {
  create(id: string, userId: string, role: string, ttlHours = 72): SessionRow {
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
    db.prepare(`
      INSERT INTO sessions (id, user_id, role, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(id, userId, role, expiresAt);
    return { id, user_id: userId, role, expires_at: expiresAt, created_at: new Date().toISOString() };
  },

  findById(id: string): SessionWithUser | undefined {
    const now = new Date().toISOString();
    return db.prepare(`
      SELECT s.*, u.name, u.email, u.phone, u.hospital_id, u.must_change_password
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ? AND u.status = 'active'
    `).get(id, now) as SessionWithUser | undefined;
  },

  delete(id: string): void {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  },

  deleteForUser(userId: string): void {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  },

  // OTP management
  saveOtp(phone: string, code: string, ttlMinutes = 5): void {
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
    db.prepare(`
      INSERT INTO otps (phone, code, attempts, expires_at)
      VALUES (?, ?, 0, ?)
      ON CONFLICT(phone) DO UPDATE SET
        code = excluded.code,
        attempts = 0,
        expires_at = excluded.expires_at,
        created_at = datetime('now')
    `).run(phone, code, expiresAt);
  },

  verifyOtp(phone: string, code: string): { valid: boolean; reason?: string } {
    const now = new Date().toISOString();
    const row = db.prepare('SELECT * FROM otps WHERE phone = ?').get(phone) as { code: string; attempts: number; expires_at: string } | undefined;
    if (!row) {
      return { valid: false, reason: 'No OTP requested for this phone number' };
    }
    if (row.expires_at < now) {
      db.prepare('DELETE FROM otps WHERE phone = ?').run(phone);
      return { valid: false, reason: 'OTP has expired. Please request a new code.' };
    }
    if (row.attempts >= 5) {
      db.prepare('DELETE FROM otps WHERE phone = ?').run(phone);
      return { valid: false, reason: 'Too many failed attempts. Please request a new OTP.' };
    }

    if (row.code === code) {
      db.prepare('DELETE FROM otps WHERE phone = ?').run(phone);
      return { valid: true };
    }

    db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE phone = ?').run(phone);
    return { valid: false, reason: `Invalid OTP code. (${4 - row.attempts} attempts remaining)` };
  },

  getLatestDevOtp(phone: string): string | null {
    const now = new Date().toISOString();
    const row = db.prepare('SELECT code FROM otps WHERE phone = ? AND expires_at > ?').get(phone, now) as { code: string } | undefined;
    return row?.code || null;
  },
};
