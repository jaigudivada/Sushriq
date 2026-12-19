import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { db } from '../db.js';
import { auditBillItems, validateAndReconcileBill } from '../../src/lib/billAuditEngine.js';
import {
  analyzePrescriptionWithWebAi,
  type SubstitutionLookupMode,
} from '../../src/lib/webSubstitutionEngine.js';
import { computeUnitPrice, normalizeItemName, stringSimilarity } from '../../src/lib/referenceCsv.js';
import type {
  BrandSaltRow,
  CghsPmjayRateRow,
  EvaluationSummary,
  InteractionRow,
  JanAushadhiRow,
  NppaCeilingRow,
  ReferenceStatusResponse,
} from '../../src/lib/referenceTypes.js';

export const referenceRouter = Router();

const NOT_MEASURED = (targetPct: number, reason: string): EvaluationSummary => ({
  status: 'NOT_MEASURED',
  measuredAt: null,
  targetPct,
  accuracyPct: null,
  passed: null,
  totalItems: 0,
  correctItems: 0,
  reason,
});

function readEvalSummary(filename: string, targetPct: number): EvaluationSummary {
  const full = path.resolve(process.cwd(), 'data/eval', filename);
  if (!fs.existsSync(full)) {
    return NOT_MEASURED(targetPct, 'Evaluation has not been run yet (no eval files supplied).');
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    if (parsed?.status === 'MEASURED') {
      return {
        status: 'MEASURED',
        measuredAt: parsed.measuredAt || null,
        targetPct: Number(parsed.targetPct ?? targetPct),
        accuracyPct: Number(parsed.accuracyPct),
        passed: Boolean(parsed.passed),
        totalItems: Number(parsed.totalItems ?? 0),
        correctItems: Number(parsed.correctItems ?? 0),
      };
    }
    return NOT_MEASURED(targetPct, parsed?.reason || 'No evaluation samples present.');
  } catch {
    return NOT_MEASURED(targetPct, 'Evaluation output file could not be read.');
  }
}

function safeCount(table: string): number {
  try {
    const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
    return Number(row?.cnt || 0);
  } catch {
    return 0;
  }
}

referenceRouter.get('/status', (_req, res) => {
  const counts = {
    nppaCeilingPrices: safeCount('nppa_ceiling_prices'),
    cghsPmjayRates: safeCount('cghs_pmjay_rates'),
    brandSaltMap: safeCount('brand_salt_map'),
    janAushadhiProducts: safeCount('jan_aushadhi_products'),
    interactions: safeCount('interactions'),
  };

  let metaRows: any[] = [];
  try {
    metaRows = db.prepare('SELECT * FROM reference_metadata').all();
  } catch {
    metaRows = [];
  }
  const metaMap = new Map(metaRows.map((m) => [m.dataset, m]));

  const mkSource = (dataset: string, count: number, minReq?: number) => {
    const m = metaMap.get(dataset);
    const status: 'loaded' | 'missing' | 'below_minimum' =
      count === 0 ? 'missing' : minReq && count < minReq ? 'below_minimum' : 'loaded';
    return {
      dataset,
      rowCount: count,
      sourceNames: m ? JSON.parse(m.source_names || '[]') : [],
      versions: m ? JSON.parse(m.versions || '[]') : [],
      latestEffectiveDate: m?.latest_effective_date || null,
      status,
      ...(minReq ? { minimumRequired: minReq } : {}),
    };
  };

  const sources = [
    mkSource('nppa_ceiling_prices', counts.nppaCeilingPrices),
    mkSource('cghs_pmjay_rates', counts.cghsPmjayRates),
    mkSource('brand_salt_map', counts.brandSaltMap, 300),
    mkSource('jan_aushadhi_products', counts.janAushadhiProducts),
    mkSource('interactions', counts.interactions, 20),
  ];

  const gaps = sources
    .filter((s) => s.status !== 'loaded')
    .map((s) =>
      s.status === 'missing'
        ? `${s.dataset}: missing (0 rows)`
        : `${s.dataset}: below minimum (${s.rowCount}/${s.minimumRequired} rows)`
    );

  const payload: ReferenceStatusResponse = {
    counts,
    gaps,
    sources,
    evaluations: {
      bills: readEvalSummary('bills_eval_result.json', 85),
      substitution: readEvalSummary('substitution_eval_result.json', 90),
    },
  };

  res.json(payload);
});

referenceRouter.post('/audit', (req, res) => {
  const validated = validateAndReconcileBill(req.body);
  if (!validated.valid) {
    res.status(400).json({
      error: 'Bill contains no valid line items to audit.',
      warnings: validated.warnings,
    });
    return;
  }

  let nppaRows: NppaCeilingRow[] = [];
  let rateRows: CghsPmjayRateRow[] = [];
  let brandRows: BrandSaltRow[] = [];
  let genericRows: JanAushadhiRow[] = [];
  try {
    nppaRows = db.prepare('SELECT * FROM nppa_ceiling_prices').all() as NppaCeilingRow[];
    rateRows = db.prepare('SELECT * FROM cghs_pmjay_rates').all() as CghsPmjayRateRow[];
    brandRows = db.prepare('SELECT * FROM brand_salt_map').all() as BrandSaltRow[];
    genericRows = db.prepare('SELECT * FROM jan_aushadhi_products').all() as JanAushadhiRow[];
  } catch {
    // Tables empty or missing -> honest "No reference found"
  }

  let collected: any = { procedures: {}, medicines: {} };
  try {
    const colPath = path.resolve(process.cwd(), 'data/collected-prices.json');
    if (fs.existsSync(colPath)) {
      collected = JSON.parse(fs.readFileSync(colPath, 'utf8'));
    }
  } catch {
    // ignore
  }

  const audit = auditBillItems(validated.bill, nppaRows, rateRows, validated.warnings);

  // Attach transparent market/online/Jan Aushadhi comparison prices separately
  // from official NPPA/CGHS statutory benchmarks so the two are never confused.
  const enrichedItems = audit.items.map((item) => {
    const normName = normalizeItemName(item.name);
    let onlineComparison: {
      label: string;
      unitPrice: number;
      sourceName: string;
      sourceUrl: string | null;
      diffUnitInr: number;
      diffPercent: number;
    } | null = null;

    // 1. Check Jan Aushadhi generic list (exact/high-similarity normalized match)
    let bestGen: { row: JanAushadhiRow; score: number } | null = null;
    for (const g of genericRows) {
      const s = Math.max(
        stringSimilarity(item.name, g.product_name),
        stringSimilarity(item.name, `${g.salt_composition} ${g.strength} ${g.dosage_form}`)
      );
      if (s >= 0.72 && (!bestGen || s > bestGen.score)) bestGen = { row: g, score: s };
    }
    if (bestGen) {
      const unit = computeUnitPrice(bestGen.row.price_mrp, bestGen.row.pack_size);
      if (unit !== null && unit > 0) {
        const diff = Number((item.billedUnitPrice - unit).toFixed(2));
        onlineComparison = {
          label: `Jan Aushadhi: ${bestGen.row.product_name} (${bestGen.row.product_code})`,
          unitPrice: unit,
          sourceName: bestGen.row.source_name,
          sourceUrl: bestGen.row.source_url,
          diffUnitInr: diff,
          diffPercent: Number(((diff / unit) * 100).toFixed(1)),
        };
      }
    }

    // 2. Check live collected hospital procedure prices (data/collected-prices.json)
    if (!onlineComparison && collected?.procedures) {
      const procEntries = Object.entries(collected.procedures) as Array<[string, any[]]>;
      const keywords: Array<[string, string[]]> = [
        ['proc-cholecystectomy', ['cholecystectomy', 'gall bladder', 'gallbladder']],
        ['proc-knee-replacement', ['knee replacement', 'tkr']],
        ['proc-cataract', ['cataract', 'phaco']],
        ['proc-angioplasty', ['angioplasty', 'ptca']],
      ];
      for (const [procId, kws] of keywords) {
        if (kws.some((k) => normName.includes(k))) {
          const hitList = procEntries.find(([id]) => id === procId)?.[1];
          if (Array.isArray(hitList) && hitList.length > 0) {
            const lowest = hitList.slice().sort((a, b) => Number(a.price) - Number(b.price))[0];
            const unit = Number(lowest.price);
            if (Number.isFinite(unit) && unit > 0) {
              const diff = Number((item.billedUnitPrice - unit).toFixed(2));
              onlineComparison = {
                label: `Online hospital benchmark (${lowest.hospitalName}, ${lowest.city})`,
                unitPrice: unit,
                sourceName: `Online price (${String(lowest.checkedAt || '').slice(0, 10)})`,
                sourceUrl: lowest.sourceUrl || null,
                diffUnitInr: diff,
                diffPercent: Number(((diff / unit) * 100).toFixed(1)),
              };
            }
          }
          break;
        }
      }
    }

    // 3. Check brand MRP dataset as market reference fallback
    if (!onlineComparison) {
      let bestBrand: { row: BrandSaltRow; score: number } | null = null;
      for (const b of brandRows) {
        const s = stringSimilarity(item.name, b.brand_name);
        if (s >= 0.78 && (!bestBrand || s > bestBrand.score)) bestBrand = { row: b, score: s };
      }
      if (bestBrand) {
        const unit = computeUnitPrice(bestBrand.row.mrp, bestBrand.row.pack_size);
        if (unit !== null && unit > 0) {
          const diff = Number((item.billedUnitPrice - unit).toFixed(2));
          onlineComparison = {
            label: `Market MRP: ${bestBrand.row.brand_name} (${bestBrand.row.salt_composition})`,
            unitPrice: unit,
            sourceName: bestBrand.row.source_name,
            sourceUrl: bestBrand.row.source_url,
            diffUnitInr: diff,
            diffPercent: Number(((diff / unit) * 100).toFixed(1)),
          };
        }
      }
    }

    return {
      ...item,
      onlineComparison,
    };
  });

  res.json({
    ...audit,
    items: enrichedItems,
    referenceLoaded: {
      nppaRows: nppaRows.length,
      cghsPmjayRows: rateRows.length,
      janAushadhiRows: genericRows.length,
      brandRows: brandRows.length,
    },
  });
});

referenceRouter.get('/substitute', (req, res) => {
  const q = String(req.query?.q || '').trim().toLowerCase();
  let brands: BrandSaltRow[] = [];
  try {
    brands = db.prepare('SELECT brand_name, salt_composition, strength, dosage_form, pack_size, mrp FROM brand_salt_map').all() as BrandSaltRow[];
  } catch {
    brands = [];
  }
  const matches = q
    ? brands.filter(
        (b) =>
          b.brand_name.toLowerCase().includes(q) ||
          b.salt_composition.toLowerCase().includes(q)
      )
    : brands;
  res.json({
    brands: matches.slice(0, 20),
    totalBrands: brands.length,
  });
});

referenceRouter.post('/substitute', async (req, res) => {
  const medicines = Array.isArray(req.body?.medicines) ? req.body.medicines : [];
  if (medicines.length === 0) {
    res.status(400).json({ error: 'Provide at least one prescribed medicine.' });
    return;
  }
  const mode: SubstitutionLookupMode = req.body?.mode === 'database' ? 'database' : 'web_ai';
  if (mode === 'web_ai' && medicines.length > 10) {
    res.status(400).json({ error: 'Maximum 10 medicines per check in Web + AI Search mode.' });
    return;
  }

  let brands: BrandSaltRow[] = [];
  let generics: JanAushadhiRow[] = [];
  let interactions: InteractionRow[] = [];
  try {
    brands = db.prepare('SELECT * FROM brand_salt_map').all() as BrandSaltRow[];
    generics = db.prepare('SELECT * FROM jan_aushadhi_products').all() as JanAushadhiRow[];
    interactions = db.prepare('SELECT * FROM interactions').all() as InteractionRow[];
  } catch {
    // Empty optional reference tables -> live web search still works independently
  }

  try {
    const analysis = await analyzePrescriptionWithWebAi(medicines, brands, generics, interactions, {
      mode,
      tavilyKey: process.env.TAVILY_API_KEY || '',
      geminiKey: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    });
    res.json({
      ...analysis,
      referenceLoaded: {
        brands: brands.length,
        generics: generics.length,
        interactions: interactions.length,
      },
    });
  } catch {
    res.status(502).json({ error: 'Live substitution search failed. Please try again or switch to Database Only mode.' });
  }
});
