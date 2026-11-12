import { db } from '../db.js';

export interface MedicineRow {
  id: string;
  brand_name: string;
  generic_molecule: string;
  dosage: string;
  pack_size: string;
  category: string;
  mrp_price: number;
  pharmacy_prices: string; // JSON
  nearby_pharmacies: string; // JSON
}

export interface ProcedureRow {
  id: string;
  name: string;
  category: string;
  description: string;
  fair_benchmark_inr: number;
  national_cap_inr: number;
  avg_stay_days: number;
  recovery_days: number;
  breakdown: string; // JSON
  statutory_caps: string; // JSON
  hospital_tiers: string; // JSON
}

export const catalogRepo = {
  findMedicines(search?: string, category?: string): MedicineRow[] {
    let query = 'SELECT * FROM medicines WHERE 1=1';
    const params: any[] = [];

    if (category && category !== 'All') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (search) {
      query += ' AND (brand_name LIKE ? OR generic_molecule LIKE ? OR category LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    query += ' ORDER BY brand_name ASC';
    return db.prepare(query).all(...params) as MedicineRow[];
  },

  findMedicineById(id: string): MedicineRow | undefined {
    return db.prepare('SELECT * FROM medicines WHERE id = ?').get(id) as MedicineRow | undefined;
  },

  upsertMedicine(m: MedicineRow): void {
    db.prepare(`
      INSERT INTO medicines (id, brand_name, generic_molecule, dosage, pack_size, category, mrp_price, pharmacy_prices, nearby_pharmacies)
      VALUES (@id, @brand_name, @generic_molecule, @dosage, @pack_size, @category, @mrp_price, @pharmacy_prices, @nearby_pharmacies)
      ON CONFLICT(id) DO UPDATE SET
        brand_name = excluded.brand_name,
        generic_molecule = excluded.generic_molecule,
        dosage = excluded.dosage,
        pack_size = excluded.pack_size,
        category = excluded.category,
        mrp_price = excluded.mrp_price,
        pharmacy_prices = excluded.pharmacy_prices,
        nearby_pharmacies = excluded.nearby_pharmacies
    `).run(m);
  },

  findProcedures(search?: string, category?: string): ProcedureRow[] {
    let query = 'SELECT * FROM procedures WHERE 1=1';
    const params: any[] = [];

    if (category && category !== 'All') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (search) {
      query += ' AND (name LIKE ? OR category LIKE ? OR description LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    query += ' ORDER BY name ASC';
    return db.prepare(query).all(...params) as ProcedureRow[];
  },

  findProcedureById(id: string): ProcedureRow | undefined {
    return db.prepare('SELECT * FROM procedures WHERE id = ?').get(id) as ProcedureRow | undefined;
  },

  upsertProcedure(p: ProcedureRow): void {
    db.prepare(`
      INSERT INTO procedures (id, name, category, description, fair_benchmark_inr, national_cap_inr, avg_stay_days, recovery_days, breakdown, statutory_caps, hospital_tiers)
      VALUES (@id, @name, @category, @description, @fair_benchmark_inr, @national_cap_inr, @avg_stay_days, @recovery_days, @breakdown, @statutory_caps, @hospital_tiers)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        description = excluded.description,
        fair_benchmark_inr = excluded.fair_benchmark_inr,
        national_cap_inr = excluded.national_cap_inr,
        avg_stay_days = excluded.avg_stay_days,
        recovery_days = excluded.recovery_days,
        breakdown = excluded.breakdown,
        statutory_caps = excluded.statutory_caps,
        hospital_tiers = excluded.hospital_tiers
    `).run(p);
  },
};
