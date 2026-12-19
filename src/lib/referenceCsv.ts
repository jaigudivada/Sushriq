/**
 * Shared CSV parsing, clinical text normalization, unit parsing, and
 * fuzzy-matching utilities for Sushriq's deterministic Bill Auditor (R1)
 * and Generic Substitution (R2) engines.
 *
 * Pure TypeScript — zero network calls, zero AI guessing.
 */

export interface ParsedCsv {
  headers: string[];
  rows: Array<{ rowNumber: number; values: Record<string, string> }>;
}

/**
 * Strict RFC-4180 CSV parser supporting quoted fields, escaped quotes (""),
 * embedded commas, and CRLF/LF newlines. Preserves 1-based file row numbers.
 */
export function parseCsv(raw: string): ParsedCsv {
  const text = raw.replace(/^\uFEFF/, '');
  const records: Array<{ rowNumber: number; fields: string[] }> = [];
  let fields: string[] = [];
  let field = '';
  let inQuotes = false;
  let lineNo = 1;
  let recordStartLine = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        if (ch === '\n') lineNo++;
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      fields.push(field.trim());
      records.push({ rowNumber: recordStartLine, fields });
      fields = [];
      field = '';
      i++;
      lineNo++;
      recordStartLine = lineNo;
    } else if (ch === '\n' || ch === '\r') {
      fields.push(field.trim());
      records.push({ rowNumber: recordStartLine, fields });
      fields = [];
      field = '';
      lineNo++;
      recordStartLine = lineNo;
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || fields.length > 0) {
    fields.push(field.trim());
    records.push({ rowNumber: recordStartLine, fields });
  }

  const nonEmpty = records.filter((r) => r.fields.some((f) => f.length > 0));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0].fields.map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((rec) => {
    const values: Record<string, string> = {};
    headers.forEach((h, idx) => {
      values[h] = (rec.fields[idx] ?? '').trim();
    });
    return { rowNumber: rec.rowNumber, values };
  });

  return { headers, rows };
}

const SALT_SYNONYMS: Record<string, string> = {
  acetaminophen: 'paracetamol',
  amoxycillin: 'amoxicillin',
  'amoxicillin trihydrate': 'amoxicillin',
  'potassium clavulanate': 'clavulanic acid',
  'clavulanate potassium': 'clavulanic acid',
  'metformin hydrochloride': 'metformin',
  'metformin hcl': 'metformin',
  'atorvastatin calcium': 'atorvastatin',
  'pantoprazole sodium': 'pantoprazole',
  'domperidone maleate': 'domperidone',
  'amlodipine besylate': 'amlodipine',
  'losartan potassium': 'losartan',
  'telmisartan': 'telmisartan',
  'azithromycin dihydrate': 'azithromycin',
  'cetirizine dihydrochloride': 'cetirizine',
  'cetirizine hcl': 'cetirizine',
  'ibuprofen': 'ibuprofen',
  'diclofenac sodium': 'diclofenac',
  'ranitidine hydrochloride': 'ranitidine',
  'omeprazole': 'omeprazole',
  'ciprofloxacin hydrochloride': 'ciprofloxacin',
  'cefixime trihydrate': 'cefixime',
  'montelukast sodium': 'montelukast',
  'levocetirizine dihydrochloride': 'levocetirizine',
  'glimepiride': 'glimepiride',
  'insulin glargine': 'insulin glargine',
  'aspirin': 'acetylsalicylic acid',
  'salbutamol sulphate': 'salbutamol',
  'albuterol': 'salbutamol',
};

const FORM_SYNONYMS: Record<string, string> = {
  tab: 'tablet',
  tabs: 'tablet',
  tablet: 'tablet',
  tablets: 'tablet',
  'film coated tablet': 'tablet',
  'film-coated tablet': 'tablet',
  'sr tablet': 'sr_tablet',
  'er tablet': 'er_tablet',
  'extended release tablet': 'er_tablet',
  'sustained release tablet': 'sr_tablet',
  'dispersible tablet': 'dt_tablet',
  dt: 'dt_tablet',
  cap: 'capsule',
  caps: 'capsule',
  capsule: 'capsule',
  capsules: 'capsule',
  'sr capsule': 'sr_capsule',
  'dr capsule': 'dr_capsule',
  inj: 'injection',
  injection: 'injection',
  iv: 'injection',
  vial: 'injection',
  amp: 'injection',
  ampoule: 'injection',
  syp: 'syrup',
  syrup: 'syrup',
  susp: 'suspension',
  suspension: 'suspension',
  sol: 'solution',
  solution: 'solution',
  drop: 'drops',
  drops: 'drops',
  'eye drops': 'eye_drops',
  'ear drops': 'ear_drops',
  'nasal spray': 'nasal_spray',
  inhaler: 'inhaler',
  cream: 'cream',
  ointment: 'ointment',
  gel: 'gel',
  lotion: 'lotion',
  powder: 'powder',
  sachet: 'sachet',
  spray: 'spray',
  patch: 'patch',
};

const ITEM_ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\btab\.?\b/gi, 'tablet'],
  [/\btabs\.?\b/gi, 'tablet'],
  [/\bcap\.?\b/gi, 'capsule'],
  [/\bcaps\.?\b/gi, 'capsule'],
  [/\binj\.?\b/gi, 'injection'],
  [/\bsyp\.?\b/gi, 'syrup'],
  [/\bsusp\.?\b/gi, 'suspension'],
  [/\bamp\.?\b/gi, 'ampoule'],
  [/\bot\b/gi, 'operating theater'],
  [/\bchgs?\b/gi, 'charges'],
  [/\bcons\.?\b/gi, 'consultation'],
  [/\bqty\.?\b/gi, 'quantity'],
  [/\blap\.?\b/gi, 'laparoscopic'],
  [/\bptca\b/gi, 'coronary angioplasty'],
  [/\btkr\b/gi, 'total knee replacement'],
  [/\blscs\b/gi, 'cesarean section'],
  [/\bc-section\b/gi, 'cesarean section'],
];

/**
 * Normalizes a single salt component string.
 */
export function normalizeSingleSalt(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return SALT_SYNONYMS[cleaned] || cleaned;
}

/**
 * Splits a single or combination salt composition on +, /, &, or "with".
 */
export function splitSaltComponents(raw: string): string[] {
  return String(raw || '')
    .split(/\s*(?:\+|\/|&|\band\b|\bwith\b)\s*/i)
    .map(normalizeSingleSalt)
    .filter(Boolean);
}

/**
 * Canonical salt string for equality comparison (components sorted alphabetically).
 */
export function normalizeSaltKey(raw: string): string {
  return splitSaltComponents(raw).sort().join('+');
}

/**
 * Normalizes a single strength token into canonical value+unit (e.g., "0.5 g" -> "500mg").
 */
export function normalizeSingleStrength(raw: string): string {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';

  const m = s.match(/^(\d+(?:\.\d+)?)\s*(mcg|µg|ug|mg|g|gm|gms|ml|l|iu|u|%|meq|mmol)(?:\s*\/\s*(\d+(?:\.\d+)?)\s*(ml|l|g))?$/i);
  if (!m) {
    return s.replace(/\s+/g, '');
  }

  let val = Number(m[1]);
  let unit = m[2].toLowerCase();
  if (unit === 'µg' || unit === 'ug') unit = 'mcg';
  if (unit === 'gm' || unit === 'gms') unit = 'g';
  if (unit === 'g') {
    val = val * 1000;
    unit = 'mg';
  } else if (unit === 'l') {
    val = val * 1000;
    unit = 'ml';
  }
  const formattedVal = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
  if (m[3] && m[4]) {
    let denomVal = Number(m[3]);
    let denomUnit = m[4].toLowerCase();
    if (denomUnit === 'l') {
      denomVal *= 1000;
      denomUnit = 'ml';
    }
    const fmtDenom = Number.isInteger(denomVal) ? String(denomVal) : String(Number(denomVal.toFixed(4)));
    return `${formattedVal}${unit}/${fmtDenom}${denomUnit}`;
  }
  return `${formattedVal}${unit}`;
}

/**
 * Normalizes a single or combination strength string (preserves component order when needed).
 */
export function splitStrengthComponents(raw: string): string[] {
  return String(raw || '')
    .split(/\s*(?:\+|&|\band\b)\s*/i)
    .map(normalizeSingleStrength)
    .filter(Boolean);
}

/**
 * Builds a strict order-independent canonical key for salt + strength pairs.
 * For combinations (e.g., Amoxicillin 500mg + Clavulanic Acid 125mg), each
 * component is bound to its own strength before sorting, preventing false swaps.
 */
export function buildCompositionKey(saltRaw: string, strengthRaw: string): string | null {
  const salts = splitSaltComponents(saltRaw);
  const strengths = splitStrengthComponents(strengthRaw);

  if (salts.length === 0 || strengths.length === 0) return null;
  if (salts.length !== strengths.length) {
    // Allow single combined strength only when there is 1 salt
    if (salts.length > 1) return null;
  }

  const pairs = salts.map((salt, idx) => `${salt}:${strengths[idx] ?? strengths[0]}`);
  return pairs.sort().join('+');
}

export function normalizeDosageForm(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return FORM_SYNONYMS[cleaned] || cleaned.replace(/\s+/g, '_');
}

/**
 * Strict substitution key: EVERY salt component, its exact strength, AND dosage form.
 */
export function buildStrictFormulationKey(
  saltRaw: string,
  strengthRaw: string,
  dosageFormRaw: string
): string | null {
  const compKey = buildCompositionKey(saltRaw, strengthRaw);
  const form = normalizeDosageForm(dosageFormRaw);
  if (!compKey || !form) return null;
  return `${compKey}|${form}`;
}

/**
 * Parses a pack size or pricing unit string (e.g. "10 tablets", "Strip of 15", "60 ml", "1 vial").
 * Returns null if no positive numeric quantity can be parsed.
 */
export interface ParsedPackUnit {
  quantity: number;
  unit: string;
}

export function parsePackSize(raw: string): ParsedPackUnit | null {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/'s\b/g, '')
    .trim();
  if (!s) return null;

  // Pattern 1: "strip of 10 tablets" / "bottle of 100 ml" / "box of 5 vials"
  const mOf = s.match(/(?:strip|bottle|box|pack|blister|vial|tube|jar)?\s*(?:of\s+)?(\d+(?:\.\d+)?)\s*([a-z]+)?/);
  if (!mOf) return null;

  const qty = Number(mOf[1]);
  if (!Number.isFinite(qty) || qty <= 0) return null;

  const rawUnit = (mOf[2] || 'unit').toLowerCase();
  const normalizedUnit = normalizeUnitToken(rawUnit);
  return { quantity: qty, unit: normalizedUnit };
}

function normalizeUnitToken(raw: string): string {
  const u = raw.toLowerCase().replace(/s$/, '');
  const map: Record<string, string> = {
    tab: 'tablet',
    tablet: 'tablet',
    cap: 'capsule',
    capsule: 'capsule',
    ml: 'ml',
    l: 'l',
    gm: 'g',
    g: 'g',
    mg: 'mg',
    vial: 'vial',
    ampoule: 'ampoule',
    amp: 'ampoule',
    stent: 'stent',
    implant: 'implant',
    dose: 'dose',
    sachet: 'sachet',
    strip: 'strip',
    unit: 'unit',
    piece: 'unit',
    pc: 'unit',
    no: 'unit',
    bottle: 'bottle',
    tube: 'tube',
    day: 'day',
    session: 'session',
    procedure: 'procedure',
  };
  return map[u] || u;
}

export function normalizeItemName(raw: string): string {
  let s = String(raw || '').toLowerCase();
  for (const [re, rep] of ITEM_ABBREVIATIONS) {
    s = s.replace(re, rep);
  }
  // Normalize "500 mg" -> "500mg"
  s = s.replace(/(\d+(?:\.\d+)?)\s+(mcg|µg|ug|mg|g|gm|ml|l|iu)\b/gi, '$1$2');
  s = s
    .replace(/[^a-z0-9\s+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

/**
 * Computes unit price (price / pack quantity). Returns null if invalid.
 */
export function computeUnitPrice(packPrice: number, packSizeRaw: string): number | null {
  if (!Number.isFinite(packPrice) || packPrice <= 0) return null;
  const parsed = parsePackSize(packSizeRaw);
  if (!parsed || parsed.quantity <= 0) return null;
  return Number((packPrice / parsed.quantity).toFixed(4));
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Combined fuzzy similarity in [0, 1] using token Jaccard overlap and
 * normalized Levenshtein distance. Used ONLY above strict thresholds.
 */
export function stringSimilarity(rawA: string, rawB: string): number {
  const a = normalizeItemName(rawA);
  const b = normalizeItemName(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const setA = new Set(a.split(' ').filter(Boolean));
  const setB = new Set(b.split(' ').filter(Boolean));
  let intersect = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersect++;
  }
  const union = setA.size + setB.size - intersect;
  const jaccard = union > 0 ? intersect / union : 0;

  const maxLen = Math.max(a.length, b.length);
  const levSim = maxLen > 0 ? 1 - levenshteinDistance(a, b) / maxLen : 0;

  return Number((0.55 * jaccard + 0.45 * levSim).toFixed(4));
}

export function isValidHttpsUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isValidIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return false;
  const ms = Date.parse(raw.trim());
  return Number.isFinite(ms);
}
