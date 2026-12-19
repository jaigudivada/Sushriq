import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../../src/lib/referenceCsv.js';
import type { PrescribedMedicineInput } from '../../src/lib/substitutionEngine.js';
import {
  analyzePrescriptionWithWebAi,
  type SubstitutionLookupMode,
} from '../../src/lib/webSubstitutionEngine.js';
import type { BrandSaltRow, InteractionRow, JanAushadhiRow } from '../../src/lib/referenceTypes.js';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_WEB_REQUESTS = 15;
const webBuckets = new Map<string, number[]>();

function isWebRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (webBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_WEB_REQUESTS) {
    webBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  webBuckets.set(ip, prev);
  return false;
}

interface ReferenceCache {
  brands: BrandSaltRow[];
  generics: JanAushadhiRow[];
  interactions: InteractionRow[];
}

let cachedRef: ReferenceCache | null = null;

function readCsvRows(filename: string): Array<Record<string, string>> {
  const full = path.resolve(process.cwd(), 'data/reference', filename);
  if (!fs.existsSync(full)) return [];
  try {
    const raw = fs.readFileSync(full, 'utf8');
    return parseCsv(raw).rows.map((r) => r.values);
  } catch {
    return [];
  }
}

function loadReferenceData(): ReferenceCache {
  if (cachedRef) return cachedRef;

  const brands: BrandSaltRow[] = readCsvRows('brand_salt_map.csv')
    .map((v) => ({
      brand_name: v.brand_name || '',
      manufacturer: v.manufacturer || '',
      salt_composition: v.salt_composition || '',
      strength: v.strength || '',
      dosage_form: v.dosage_form || '',
      pack_size: v.pack_size || '',
      mrp: Number(v.mrp) || 0,
      effective_date: v.effective_date || '',
      source_name: v.source_name || '',
      source_url: v.source_url || '',
      version: v.version || '',
      license: v.license || '',
    }))
    .filter((b) => b.brand_name && b.salt_composition && b.mrp > 0);

  const generics: JanAushadhiRow[] = readCsvRows('jan_aushadhi_products.csv')
    .map((v) => ({
      product_name: v.product_name || '',
      salt_composition: v.salt_composition || '',
      strength: v.strength || '',
      dosage_form: v.dosage_form || '',
      pack_size: v.pack_size || '',
      price_mrp: Number(v.price_mrp) || 0,
      product_code: v.product_code || '',
      effective_date: v.effective_date || '',
      source_name: v.source_name || '',
      source_url: v.source_url || '',
      version: v.version || '',
      license: v.license || '',
    }))
    .filter((g) => g.product_name && g.salt_composition && g.price_mrp > 0);

  const interactions: InteractionRow[] = readCsvRows('interactions.csv')
    .map((v) => ({
      drugA_salt: v.drugA_salt || '',
      drugB_salt: v.drugB_salt || '',
      severity: (v.severity as 'major' | 'moderate' | 'minor') || 'moderate',
      effect: v.effect || '',
      recommendation: v.recommendation || '',
      source: v.source || '',
      source_url: v.source_url || '',
      version: v.version || '',
      license: v.license || '',
    }))
    .filter((ix) => ix.drugA_salt && ix.drugB_salt);

  cachedRef = { brands, generics, interactions };
  return cachedRef;
}

export default async function handler(req: any, res: any) {
  const { brands, generics, interactions } = loadReferenceData();

  if (req.method === 'GET') {
    const q = String(req.query?.q || '').trim().toLowerCase();
    const matches = q
      ? brands.filter(
          (b) =>
            b.brand_name.toLowerCase().includes(q) ||
            b.salt_composition.toLowerCase().includes(q)
        )
      : brands;
    res.status(200).json({
      brands: matches.slice(0, 20).map((b) => ({
        brand_name: b.brand_name,
        salt_composition: b.salt_composition,
        strength: b.strength,
        dosage_form: b.dosage_form,
        pack_size: b.pack_size,
        mrp: b.mrp,
      })),
      totalBrands: brands.length,
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawList = Array.isArray(req.body?.medicines) ? req.body.medicines : [];
  if (rawList.length === 0) {
    res.status(400).json({ error: 'Provide at least one prescribed medicine.' });
    return;
  }
  const mode: SubstitutionLookupMode = req.body?.mode === 'database' ? 'database' : 'web_ai';
  if (mode === 'web_ai') {
    const clientIp =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    if (isWebRateLimited(clientIp)) {
      res.status(429).json({ error: 'Too many live searches. Wait a minute or switch to Database Only mode.' });
      return;
    }
  }

  const maxMeds = mode === 'web_ai' ? 10 : 50;
  if (rawList.length > maxMeds) {
    res.status(400).json({ error: `Maximum ${maxMeds} medicines per check in ${mode === 'web_ai' ? 'Web + AI Search' : 'Database'} mode.` });
    return;
  }

  const medicines: PrescribedMedicineInput[] = rawList
    .filter((m: any) => m && typeof m.name === 'string' && m.name.trim().length > 0)
    .map((m: any) => ({
      name: String(m.name).trim().slice(0, 140),
      strength: typeof m.strength === 'string' ? m.strength.trim().slice(0, 60) : undefined,
      form: typeof m.form === 'string' ? m.form.trim().slice(0, 60) : undefined,
      dosage: typeof m.dosage === 'string' ? m.dosage.trim().slice(0, 80) : undefined,
      duration: typeof m.duration === 'string' ? m.duration.trim().slice(0, 60) : undefined,
      quantityPacks: Math.max(1, Math.min(100, Number(m.quantityPacks) || 1)),
    }));

  if (medicines.length === 0) {
    res.status(400).json({ error: 'Provide at least one valid medicine name.' });
    return;
  }

  const analysis = await analyzePrescriptionWithWebAi(medicines, brands, generics, interactions, {
    mode,
    tavilyKey: process.env.TAVILY_API_KEY || '',
    geminiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  });
  res.status(200).json({
    ...analysis,
    referenceLoaded: {
      brands: brands.length,
      generics: generics.length,
      interactions: interactions.length,
    },
  });
}
