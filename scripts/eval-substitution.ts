import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../src/lib/referenceCsv.js';
import { findStrictGenericEquivalent, lookupBrandInDatabase } from '../src/lib/substitutionEngine.js';
import type { BrandSaltRow, JanAushadhiRow } from '../src/lib/referenceTypes.js';

const REF_DIR = path.resolve(process.cwd(), 'data/reference');
const GT_PATH = path.resolve(process.cwd(), 'data/eval/prescriptions_ground_truth.csv');
const OUT_PATH = path.resolve(process.cwd(), 'data/eval/substitution_eval_result.json');
const TARGET_PCT = 90;

function loadBrandRows(): BrandSaltRow[] {
  const full = path.join(REF_DIR, 'brand_salt_map.csv');
  if (!fs.existsSync(full)) return [];
  return parseCsv(fs.readFileSync(full, 'utf8')).rows.map(({ values: v }) => ({
    brand_name: v.brand_name,
    manufacturer: v.manufacturer,
    salt_composition: v.salt_composition,
    strength: v.strength,
    dosage_form: v.dosage_form,
    pack_size: v.pack_size,
    mrp: Number(v.mrp),
    effective_date: v.effective_date,
    source_name: v.source_name,
    source_url: v.source_url,
    version: v.version,
    license: v.license,
  }));
}

function loadGenericRows(): JanAushadhiRow[] {
  const full = path.join(REF_DIR, 'jan_aushadhi_products.csv');
  if (!fs.existsSync(full)) return [];
  return parseCsv(fs.readFileSync(full, 'utf8')).rows.map(({ values: v }) => ({
    product_name: v.product_name,
    salt_composition: v.salt_composition,
    strength: v.strength,
    dosage_form: v.dosage_form,
    pack_size: v.pack_size,
    price_mrp: Number(v.price_mrp),
    product_code: v.product_code,
    effective_date: v.effective_date,
    source_name: v.source_name,
    source_url: v.source_url,
    version: v.version,
    license: v.license,
  }));
}

function main() {
  const gtExists = fs.existsSync(GT_PATH);
  const gtRows = gtExists ? parseCsv(fs.readFileSync(GT_PATH, 'utf8')).rows.map((r) => r.values) : [];

  if (!gtExists || gtRows.length === 0) {
    const out = {
      status: 'NOT_MEASURED',
      measuredAt: null,
      targetPct: TARGET_PCT,
      accuracyPct: null,
      passed: null,
      totalItems: 0,
      correctItems: 0,
      reason: 'data/eval/prescriptions_ground_truth.csv has 0 rows. Supply 30 faculty-reviewed prescriptions to measure.',
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');
    console.log('[eval:substitution] NOT MEASURED —', out.reason);
    return;
  }

  const brands = loadBrandRows();
  const generics = loadGenericRows();

  let totalItems = 0;
  let correctItems = 0;
  const confusion: Array<{
    prescriptionId: string;
    prescribedBrand: string;
    expectedCode: string;
    predictedCode: string;
    reason: string;
  }> = [];

  for (const r of gtRows) {
    totalItems++;
    const rxId = r.prescription_id || '';
    const brandName = r.prescribed_brand || '';
    const expected = (r.expected_generic_product_code || 'NONE').trim().toUpperCase();

    const lookup = lookupBrandInDatabase(brandName, brands);
    let predicted = 'NONE';
    let reason = '';

    if (lookup.status !== 'matched' || !lookup.brand) {
      predicted = 'NONE';
      reason = 'Brand not in database';
    } else {
      const eq = findStrictGenericEquivalent(lookup.brand, generics);
      predicted = eq ? eq.product_code.trim().toUpperCase() : 'NONE';
      if (!eq) reason = 'No exact salt+strength+form generic found';
    }

    if (predicted === expected) {
      correctItems++;
    } else {
      confusion.push({
        prescriptionId: rxId,
        prescribedBrand: brandName,
        expectedCode: expected,
        predictedCode: predicted,
        reason: reason || 'Product code mismatch',
      });
    }
  }

  const accuracyPct = totalItems > 0 ? Number(((correctItems / totalItems) * 100).toFixed(1)) : 0;
  const passed = accuracyPct >= TARGET_PCT;

  const out = {
    status: 'MEASURED',
    measuredAt: new Date().toISOString(),
    targetPct: TARGET_PCT,
    accuracyPct,
    passed,
    totalItems,
    correctItems,
    confusion,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');

  console.log(`[eval:substitution] Accuracy: ${accuracyPct}% (${correctItems}/${totalItems}) — target >= ${TARGET_PCT}% => ${passed ? 'PASS' : 'FAIL'}`);
  if (confusion.length > 0) {
    console.log(`  Confusion list (${confusion.length}):`);
    confusion.forEach((c) => console.log(`    * ${c.prescriptionId} | ${c.prescribedBrand}: expected ${c.expectedCode}, got ${c.predictedCode} (${c.reason})`));
  }
}

main();
