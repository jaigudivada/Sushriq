import { Router } from 'express';
import { catalogRepo } from '../repo/catalogRepo.js';

export const catalogRouter = Router();

// 1. Medicines Price Directory (Plain lookup, no AI suggestions)
catalogRouter.get('/medicines', (req, res) => {
  const search = req.query.q as string | undefined;
  const category = req.query.category as string | undefined;

  const rawMedicines = catalogRepo.findMedicines(search, category);
  const medicines = rawMedicines.map((m) => ({
    id: m.id,
    brandName: m.brand_name,
    genericMolecule: m.generic_molecule,
    dosage: m.dosage,
    packSize: m.pack_size,
    category: m.category,
    mrpPrice: m.mrp_price,
    pharmacyPrices: JSON.parse(m.pharmacy_prices || '[]'),
    nearbyPharmacies: JSON.parse(m.nearby_pharmacies || '[]'),
  }));

  res.json({ medicines });
});

// 2. Procedure Statutory Pricing Benchmarks
catalogRouter.get('/procedures', (req, res) => {
  const search = req.query.q as string | undefined;
  const category = req.query.category as string | undefined;

  const rawProcedures = catalogRepo.findProcedures(search, category);
  const procedures = rawProcedures.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    fairBenchmarkINR: p.fair_benchmark_inr,
    nationalUpperLimitCapINR: p.national_cap_inr,
    avgStayDays: p.avg_stay_days,
    recoveryDays: p.recovery_days,
    breakdown: JSON.parse(p.breakdown || '{}'),
    statutoryCaps: JSON.parse(p.statutory_caps || '[]'),
    hospitalTiers: JSON.parse(p.hospital_tiers || '[]'),
  }));

  res.json({ procedures });
});
