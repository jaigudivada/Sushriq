export type PriceStatus =
  | 'verified'
  | 'web_found'
  | 'ai_suggested_unverified'
  | 'user_reported';

export interface ProcedureBenchmark {
  source: string;
  sourceUrl: string | null;
  effectiveDate: string;
  amount: number;
  status: PriceStatus;
}

export interface HospitalPriceEntry {
  hospitalName: string;
  city: string;
  price: number;
  sourceUrl: string;
  checkedAt: string;
  status: PriceStatus;
}

export interface VerifiedProcedureRecord {
  id: string;
  procedureName: string;
  benchmark: ProcedureBenchmark;
  hospitalPrices: HospitalPriceEntry[];
}

export interface StorePriceEntry {
  store: string;
  price: number;
  mrp: number;
  sourceUrl: string;
  checkedAt: string;
  status: PriceStatus;
}

export interface VerifiedMedicineRecord {
  id: string;
  medicineName: string;
  strength: string;
  pack: string;
  storePrices: StorePriceEntry[];
}

export const STORE_DOMAIN_MAP: Record<string, string[]> = {
  netmeds: ['netmeds.com'],
  '1mg': ['1mg.com'],
  'tata 1mg': ['1mg.com'],
  pharmeasy: ['pharmeasy.in'],
  apollo: ['apollopharmacy.in', 'apollo247.com'],
  'apollo pharmacy': ['apollopharmacy.in', 'apollo247.com'],
  'jan aushadhi': ['janaushadhi.gov.in'],
};

export function getStatusLabel(status: PriceStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'web_found':
      return 'Web found';
    case 'user_reported':
      return 'Unverified estimate (user reported)';
    case 'ai_suggested_unverified':
    default:
      return 'Unverified estimate';
  }
}

export function isValidHttpsUrl(raw: unknown): URL | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hostnameMatchesAllowed(hostname: string, allowedDomains: string[]): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return allowedDomains.some((d) => {
    const domain = d.toLowerCase().replace(/^www\./, '');
    return host === domain || host.endsWith(`.${domain}`);
  });
}

export function hostnameMatchesStore(hostname: string, storeName: string): boolean {
  const key = storeName.trim().toLowerCase();
  const matchedKey = Object.keys(STORE_DOMAIN_MAP).find(
    (k) => key === k || key.includes(k)
  );
  if (!matchedKey) return false;
  return hostnameMatchesAllowed(hostname, STORE_DOMAIN_MAP[matchedKey]);
}

export interface ValidationResult<T> {
  accepted: T[];
  rejected: { raw: unknown; reason: string }[];
}

export function validateHospitalPriceRows(
  rows: unknown[],
  allowedHospitalDomains: string[],
  nowIso = new Date().toISOString()
): ValidationResult<HospitalPriceEntry> {
  const accepted: HospitalPriceEntry[] = [];
  const rejected: { raw: unknown; reason: string }[] = [];
  const seen = new Set<string>();

  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') {
      rejected.push({ raw, reason: 'Row is not an object' });
      continue;
    }
    const r = raw as Record<string, unknown>;
    const hospitalName = typeof r.hospitalName === 'string' ? r.hospitalName.trim() : '';
    const city = typeof r.city === 'string' ? r.city.trim() : '';
    const price = Number(r.price);
    const url = isValidHttpsUrl(r.sourceUrl);

    if (!hospitalName || !city) {
      rejected.push({ raw, reason: 'Missing hospitalName or city' });
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      rejected.push({ raw, reason: `Invalid price: ${String(r.price)} (must be > 0)` });
      continue;
    }
    if (!url) {
      rejected.push({ raw, reason: 'sourceUrl is missing or not a valid https URL' });
      continue;
    }
    if (!hostnameMatchesAllowed(url.hostname, allowedHospitalDomains)) {
      const normalizedHosp = hospitalName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normalizedHost = url.hostname.toLowerCase().replace(/^www\./, '').split('.')[0].replace(/[^a-z0-9]/g, '');
      if (!normalizedHost || (!normalizedHosp.includes(normalizedHost) && !normalizedHost.includes(normalizedHosp.slice(0, 6)))) {
        rejected.push({ raw, reason: `Domain ${url.hostname} does not match hospital or allowed domains` });
        continue;
      }
    }

    const dedupeKey = `${hospitalName.toLowerCase()}|${city.toLowerCase()}|${url.hostname.toLowerCase()}`;
    if (seen.has(dedupeKey)) {
      rejected.push({ raw, reason: 'Duplicate hospital/city/domain entry' });
      continue;
    }
    seen.add(dedupeKey);

    accepted.push({
      hospitalName,
      city,
      price: Math.round(price),
      sourceUrl: url.toString(),
      checkedAt: nowIso,
      status: 'web_found',
    });
  }

  return { accepted, rejected };
}

export function validateStorePriceRows(
  rows: unknown[],
  nowIso = new Date().toISOString()
): ValidationResult<StorePriceEntry> {
  const accepted: StorePriceEntry[] = [];
  const rejected: { raw: unknown; reason: string }[] = [];
  const seen = new Set<string>();

  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') {
      rejected.push({ raw, reason: 'Row is not an object' });
      continue;
    }
    const r = raw as Record<string, unknown>;
    const store = typeof r.store === 'string' ? r.store.trim() : '';
    const price = Number(r.price);
    const mrp = Number(r.mrp);
    const url = isValidHttpsUrl(r.sourceUrl);

    if (!store) {
      rejected.push({ raw, reason: 'Missing store name' });
      continue;
    }
    if (!Number.isFinite(price) || price <= 0) {
      rejected.push({ raw, reason: `Invalid price: ${String(r.price)} (must be > 0)` });
      continue;
    }
    if (!Number.isFinite(mrp) || mrp <= 0) {
      rejected.push({ raw, reason: `Invalid mrp: ${String(r.mrp)} (must be > 0)` });
      continue;
    }
    if (price > mrp) {
      rejected.push({ raw, reason: `price (${price}) exceeds mrp (${mrp})` });
      continue;
    }
    if (!url) {
      rejected.push({ raw, reason: 'sourceUrl is missing or not a valid https URL' });
      continue;
    }
    if (!hostnameMatchesStore(url.hostname, store)) {
      rejected.push({ raw, reason: `Domain ${url.hostname} does not match store "${store}"` });
      continue;
    }

    const dedupeKey = `${store.toLowerCase()}|${url.hostname.toLowerCase()}`;
    if (seen.has(dedupeKey)) {
      rejected.push({ raw, reason: 'Duplicate store entry' });
      continue;
    }
    seen.add(dedupeKey);

    accepted.push({
      store,
      price: Number(price.toFixed(2)),
      mrp: Number(mrp.toFixed(2)),
      sourceUrl: url.toString(),
      checkedAt: nowIso,
      status: 'web_found',
    });
  }

  return { accepted, rejected };
}

export function computePercentDiff(price: number, benchmark: number): number {
  if (!Number.isFinite(benchmark) || benchmark <= 0) return 0;
  return Number((((price - benchmark) / benchmark) * 100).toFixed(1));
}

export function computeSavings(
  brandedPrice: number,
  genericPrice: number
): { amount: number; percent: number } {
  if (!Number.isFinite(brandedPrice) || brandedPrice <= 0 || !Number.isFinite(genericPrice)) {
    return { amount: 0, percent: 0 };
  }
  const amount = Math.max(0, Number((brandedPrice - genericPrice).toFixed(2)));
  const percent = Number(((amount / brandedPrice) * 100).toFixed(1));
  return { amount, percent };
}

export function isPriceStale(checkedAt: string | null | undefined, maxAgeDays = 7, nowMs = Date.now()): boolean {
  if (!checkedAt) return true;
  const ts = Date.parse(checkedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > maxAgeDays * 24 * 60 * 60 * 1000;
}

export function parseStrictJsonArray(rawText: string): {
  ok: boolean;
  data: unknown[];
  error?: string;
} {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, data: [], error: 'Empty AI response' };
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) {
      return { ok: false, data: [], error: 'Expected a JSON array' };
    }
    return { ok: true, data: parsed };
  } catch (err: any) {
    return { ok: false, data: [], error: err?.message || 'Invalid JSON' };
  }
}
