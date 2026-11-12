import { db } from '../db.js';

export interface HospitalRow {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  contact_number: string;
  email: string;
  status: 'active' | 'inactive';
  departments: string; // JSON string array
  created_at: string;
}

export const hospitalRepo = {
  findAll(): HospitalRow[] {
    return db.prepare('SELECT * FROM hospitals ORDER BY name ASC').all() as HospitalRow[];
  },

  findById(id: string): HospitalRow | undefined {
    return db.prepare('SELECT * FROM hospitals WHERE id = ?').get(id) as HospitalRow | undefined;
  },

  findByCode(code: string): HospitalRow | undefined {
    return db.prepare('SELECT * FROM hospitals WHERE code = ?').get(code) as HospitalRow | undefined;
  },

  create(hospital: Omit<HospitalRow, 'created_at'>): void {
    db.prepare(`
      INSERT INTO hospitals (id, name, code, city, address, contact_number, email, status, departments)
      VALUES (@id, @name, @code, @city, @address, @contact_number, @email, @status, @departments)
    `).run(hospital);
  },

  setStatus(id: string, status: 'active' | 'inactive'): void {
    db.prepare('UPDATE hospitals SET status = ? WHERE id = ?').run(status, id);
  },

  delete(id: string): void {
    db.prepare('DELETE FROM hospitals WHERE id = ?').run(id);
  },
};
