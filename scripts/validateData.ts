import fs from 'node:fs';
import path from 'node:path';
import {
  buildStrictFormulationKey,
  isValidHttpsUrl,
  isValidIsoDate,
  normalizeItemName,
  normalizeSingleSalt,
  parseCsv,
  parsePackSize,
} from '../src/lib/referenceCsv.js';
import { makeInteractionPairKey } from '../src/lib/substitutionEngine.js';

export const REF_DIR = path.resolve(process.cwd(), 'data/reference');

export interface DatasetValidationResult {
  file: string;
  rowCount: number;
  minimumRequired: number | null;
  errors: string[];
  warnings: string[];
}

interface DatasetSpec {
  file: string;
  requiredColumns: string[];
  minimumRequired: number | null;
  validateRow: (
    values: Record<string, string>,
    rowNumber: number,
    seen: Set<string>
  ) => string[];
}

function checkRequiredNonEmpty(values: Record<string, string>, cols: string[], rowNumber: number, file: string): string[] {
  const errs: string[] = [];
  for (const col of cols) {
    if (!values[col] || !values[col].trim()) {
      errs.push(`${file} row ${rowNumber}: "${col}" is empty`);
    }
  }
  return errs;
}

function checkPositivePrice(raw: string, col: string, rowNumber: number, file: string): string[] {
  const num = Number(raw);
  if (!raw || !Number.isFinite(num) || num <= 0) {
    return [`${file} row ${rowNumber}: "${col}" must be a positive number (got "${raw}")`];
  }
  return [];
}

const SPECS: DatasetSpec[] = [
  {
    file: 'nppa_ceiling_prices.csv',
    requiredColumns: [
      'formulation',
      'salt_composition',
      'strength',
      'dosage_form',
      'unit',
      'ceiling_price',
      'order_notification',
      'effective_date',
      'source_name',
      'source_url',
      'version',
      'license',
    ],
    minimumRequired: null,
    validateRow: (v, rowNo, seen) => {
      const f = 'nppa_ceiling_prices.csv';
      const errs = checkRequiredNonEmpty(v, [
        'formulation', 'salt_composition', 'strength', 'dosage_form', 'unit',
        'order_notification', 'effective_date', 'source_name', 'source_url', 'version', 'license',
      ], rowNo, f);
      errs.push(...checkPositivePrice(v.ceiling_price, 'ceiling_price', rowNo, f));
      if (v.unit && !parsePackSize(v.unit)) {
        errs.push(`${f} row ${rowNo}: cannot parse unit "${v.unit}"`);
      }
      const key = buildStrictFormulationKey(v.salt_composition, v.strength, v.dosage_form);
      if (!key) {
        errs.push(`${f} row ${rowNo}: cannot normalize salt/strength/dosage_form ("${v.salt_composition}" / "${v.strength}" / "${v.dosage_form}")`);
      } else if (seen.has(key)) {
        errs.push(`${f} row ${rowNo}: duplicate formulation key "${key}"`);
      } else {
        seen.add(key);
      }
      if (v.effective_date && !isValidIsoDate(v.effective_date)) {
        errs.push(`${f} row ${rowNo}: effective_date must be YYYY-MM-DD (got "${v.effective_date}")`);
      }
      if (v.source_url && !isValidHttpsUrl(v.source_url)) {
        errs.push(`${f} row ${rowNo}: source_url must be a valid https:// URL`);
      }
      return errs;
    },
  },
  {
    file: 'cghs_pmjay_rates.csv',
    requiredColumns: [
      'procedure_name',
      'code',
      'rate',
      'scheme',
      'tier_or_nabh_status',
      'version',
      'effective_date',
      'source_name',
      'source_url',
      'license',
    ],
    minimumRequired: null,
    validateRow: (v, rowNo, seen) => {
      const f = 'cghs_pmjay_rates.csv';
      const errs = checkRequiredNonEmpty(v, [
        'procedure_name', 'code', 'scheme', 'tier_or_nabh_status',
        'version', 'effective_date', 'source_name', 'source_url', 'license',
      ], rowNo, f);
      errs.push(...checkPositivePrice(v.rate, 'rate', rowNo, f));
      if (v.scheme && v.scheme !== 'CGHS' && v.scheme !== 'PM-JAY') {
        errs.push(`${f} row ${rowNo}: scheme must be "CGHS" or "PM-JAY" (got "${v.scheme}")`);
      }
      const key = `${v.scheme}|${normalizeItemName(v.code)}|${normalizeItemName(v.tier_or_nabh_status)}|${normalizeItemName(v.version)}`;
      if (v.code) {
        if (seen.has(key)) {
          errs.push(`${f} row ${rowNo}: duplicate rate key "${key}"`);
        } else {
          seen.add(key);
        }
      }
      if (v.effective_date && !isValidIsoDate(v.effective_date)) {
        errs.push(`${f} row ${rowNo}: effective_date must be YYYY-MM-DD (got "${v.effective_date}")`);
      }
      if (v.source_url && !isValidHttpsUrl(v.source_url)) {
        errs.push(`${f} row ${rowNo}: source_url must be a valid https:// URL`);
      }
      return errs;
    },
  },
  {
    file: 'brand_salt_map.csv',
    requiredColumns: [
      'brand_name',
      'manufacturer',
      'salt_composition',
      'strength',
      'dosage_form',
      'pack_size',
      'mrp',
      'effective_date',
      'source_name',
      'source_url',
      'version',
      'license',
    ],
    minimumRequired: 300,
    validateRow: (v, rowNo, seen) => {
      const f = 'brand_salt_map.csv';
      const errs = checkRequiredNonEmpty(v, [
        'brand_name', 'manufacturer', 'salt_composition', 'strength', 'dosage_form',
        'pack_size', 'effective_date', 'source_name', 'source_url', 'version', 'license',
      ], rowNo, f);
      errs.push(...checkPositivePrice(v.mrp, 'mrp', rowNo, f));
      if (v.pack_size && !parsePackSize(v.pack_size)) {
        errs.push(`${f} row ${rowNo}: cannot parse pack_size "${v.pack_size}"`);
      }
      const formKey = buildStrictFormulationKey(v.salt_composition, v.strength, v.dosage_form);
      if (!formKey) {
        errs.push(`${f} row ${rowNo}: cannot normalize salt/strength/dosage_form`);
      }
      const key = `${normalizeItemName(v.brand_name)}|${formKey || ''}|${normalizeItemName(v.pack_size)}`;
      if (v.brand_name) {
        if (seen.has(key)) {
          errs.push(`${f} row ${rowNo}: duplicate brand entry "${v.brand_name}" (${v.strength}, ${v.dosage_form}, ${v.pack_size})`);
        } else {
          seen.add(key);
        }
      }
      if (v.effective_date && !isValidIsoDate(v.effective_date)) {
        errs.push(`${f} row ${rowNo}: effective_date must be YYYY-MM-DD (got "${v.effective_date}")`);
      }
      if (v.source_url && !isValidHttpsUrl(v.source_url)) {
        errs.push(`${f} row ${rowNo}: source_url must be a valid https:// URL`);
      }
      return errs;
    },
  },
  {
    file: 'jan_aushadhi_products.csv',
    requiredColumns: [
      'product_name',
      'salt_composition',
      'strength',
      'dosage_form',
      'pack_size',
      'price_mrp',
      'product_code',
      'effective_date',
      'source_name',
      'source_url',
      'version',
      'license',
    ],
    minimumRequired: null,
    validateRow: (v, rowNo, seen) => {
      const f = 'jan_aushadhi_products.csv';
      const errs = checkRequiredNonEmpty(v, [
        'product_name', 'salt_composition', 'strength', 'dosage_form', 'pack_size',
        'product_code', 'effective_date', 'source_name', 'source_url', 'version', 'license',
      ], rowNo, f);
      errs.push(...checkPositivePrice(v.price_mrp, 'price_mrp', rowNo, f));
      if (v.pack_size && !parsePackSize(v.pack_size)) {
        errs.push(`${f} row ${rowNo}: cannot parse pack_size "${v.pack_size}"`);
      }
      if (!buildStrictFormulationKey(v.salt_composition, v.strength, v.dosage_form)) {
        errs.push(`${f} row ${rowNo}: cannot normalize salt/strength/dosage_form`);
      }
      const codeKey = v.product_code.trim().toLowerCase();
      if (codeKey) {
        if (seen.has(codeKey)) {
          errs.push(`${f} row ${rowNo}: duplicate product_code "${v.product_code}"`);
        } else {
          seen.add(codeKey);
        }
      }
      if (v.effective_date && !isValidIsoDate(v.effective_date)) {
        errs.push(`${f} row ${rowNo}: effective_date must be YYYY-MM-DD (got "${v.effective_date}")`);
      }
      if (v.source_url && !isValidHttpsUrl(v.source_url)) {
        errs.push(`${f} row ${rowNo}: source_url must be a valid https:// URL`);
      }
      return errs;
    },
  },
  {
    file: 'interactions.csv',
    requiredColumns: [
      'drugA_salt',
      'drugB_salt',
      'severity',
      'effect',
      'recommendation',
      'source',
      'source_url',
      'version',
      'license',
    ],
    minimumRequired: 20,
    validateRow: (v, rowNo, seen) => {
      const f = 'interactions.csv';
      const errs = checkRequiredNonEmpty(v, [
        'drugA_salt', 'drugB_salt', 'severity', 'effect', 'recommendation',
        'source', 'source_url', 'version', 'license',
      ], rowNo, f);
      if (v.severity && !['major', 'moderate', 'minor'].includes(v.severity.toLowerCase())) {
        errs.push(`${f} row ${rowNo}: severity must be major|moderate|minor (got "${v.severity}")`);
      }
      const a = normalizeSingleSalt(v.drugA_salt);
      const b = normalizeSingleSalt(v.drugB_salt);
      if (a && b && a === b) {
        errs.push(`${f} row ${rowNo}: self-interaction (${a} + ${b}) is invalid`);
      } else if (a && b) {
        const pairKey = makeInteractionPairKey(a, b);
        if (seen.has(pairKey)) {
          errs.push(`${f} row ${rowNo}: duplicate interaction pair "${a}" + "${b}"`);
        } else {
          seen.add(pairKey);
        }
      }
      if (v.source_url && !isValidHttpsUrl(v.source_url)) {
        errs.push(`${f} row ${rowNo}: source_url must be a valid https:// URL`);
      }
      return errs;
    },
  },
];

export function validateAllReferenceData(baseDir = REF_DIR): DatasetValidationResult[] {
  const results: DatasetValidationResult[] = [];

  for (const spec of SPECS) {
    const filePath = path.join(baseDir, spec.file);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!fs.existsSync(filePath)) {
      errors.push(`${spec.file}: file is missing at ${filePath}`);
      results.push({ file: spec.file, rowCount: 0, minimumRequired: spec.minimumRequired, errors, warnings });
      continue;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = parseCsv(raw);

    const missingCols = spec.requiredColumns.filter((c) => !parsed.headers.includes(c));
    if (missingCols.length > 0) {
      errors.push(`${spec.file} header: missing required column(s): ${missingCols.join(', ')}`);
      results.push({ file: spec.file, rowCount: 0, minimumRequired: spec.minimumRequired, errors, warnings });
      continue;
    }

    const seen = new Set<string>();
    for (const row of parsed.rows) {
      errors.push(...spec.validateRow(row.values, row.rowNumber, seen));
    }

    if (parsed.rows.length === 0) {
      warnings.push(`${spec.file}: EMPTY (0 rows — marked "missing", awaiting verified data)`);
    } else if (spec.minimumRequired && parsed.rows.length < spec.minimumRequired) {
      warnings.push(`${spec.file}: BELOW MINIMUM (${parsed.rows.length}/${spec.minimumRequired} rows)`);
    }

    results.push({
      file: spec.file,
      rowCount: parsed.rows.length,
      minimumRequired: spec.minimumRequired,
      errors,
      warnings,
    });
  }

  return results;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('validateData.ts')) {
  const results = validateAllReferenceData();
  let totalErrors = 0;

  console.log('=== Sushriq Reference Data Validation ===');
  for (const r of results) {
    totalErrors += r.errors.length;
    const minNote = r.minimumRequired ? ` / min ${r.minimumRequired}` : '';
    const status = r.errors.length > 0 ? 'FAIL' : r.rowCount === 0 ? 'EMPTY (schema OK)' : 'PASS';
    console.log(`[${status}] ${r.file}: ${r.rowCount} rows${minNote}`);
    for (const w of r.warnings) console.warn(`  WARN: ${w}`);
    for (const e of r.errors) console.error(`  ERROR: ${e}`);
  }

  if (totalErrors > 0) {
    console.error(`\nValidation FAILED with ${totalErrors} error(s).`);
    process.exit(1);
  }
  console.log('\nSchema validation PASSED (0 invalid rows).');
}
