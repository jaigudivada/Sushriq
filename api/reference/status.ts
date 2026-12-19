import fs from 'node:fs';
import path from 'node:path';

function readEval(filename: string, targetPct: number) {
  const full = path.resolve(process.cwd(), 'data/eval', filename);
  if (!fs.existsSync(full)) {
    return { status: 'NOT_MEASURED', measuredAt: null, targetPct, accuracyPct: null, passed: null, totalItems: 0, correctItems: 0 };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    return parsed?.status === 'MEASURED'
      ? {
          status: 'MEASURED',
          measuredAt: parsed.measuredAt || null,
          targetPct: Number(parsed.targetPct ?? targetPct),
          accuracyPct: Number(parsed.accuracyPct),
          passed: Boolean(parsed.passed),
          totalItems: Number(parsed.totalItems ?? 0),
          correctItems: Number(parsed.correctItems ?? 0),
        }
      : { status: 'NOT_MEASURED', measuredAt: null, targetPct, accuracyPct: null, passed: null, totalItems: 0, correctItems: 0 };
  } catch {
    return { status: 'NOT_MEASURED', measuredAt: null, targetPct, accuracyPct: null, passed: null, totalItems: 0, correctItems: 0 };
  }
}

function countCsvRows(filename: string): number {
  const full = path.resolve(process.cwd(), 'data/reference', filename);
  if (!fs.existsSync(full)) return 0;
  try {
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    return Math.max(0, lines.length - 1);
  } catch {
    return 0;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const nppa = countCsvRows('nppa_ceiling_prices.csv');
  const cghs = countCsvRows('cghs_pmjay_rates.csv');
  const brands = countCsvRows('brand_salt_map.csv');
  const generics = countCsvRows('jan_aushadhi_products.csv');
  const interactions = countCsvRows('interactions.csv');

  const mk = (dataset: string, rowCount: number, minReq?: number) => ({
    dataset,
    rowCount,
    sourceNames: [],
    versions: [],
    latestEffectiveDate: null,
    status: rowCount === 0 ? 'missing' : minReq && rowCount < minReq ? 'below_minimum' : 'loaded',
    ...(minReq ? { minimumRequired: minReq } : {}),
  });

  res.status(200).json({
    counts: {
      nppaCeilingPrices: nppa,
      cghsPmjayRates: cghs,
      brandSaltMap: brands,
      janAushadhiProducts: generics,
      interactions,
    },
    gaps: [],
    sources: [
      mk('nppa_ceiling_prices', nppa),
      mk('cghs_pmjay_rates', cghs),
      mk('brand_salt_map', brands, 300),
      mk('jan_aushadhi_products', generics),
      mk('interactions', interactions, 20),
    ],
    evaluations: {
      bills: readEval('bills_eval_result.json', 85),
      substitution: readEval('substitution_eval_result.json', 90),
    },
  });
}
