import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildStrictFormulationKey,
  computeUnitPrice,
  normalizeItemName,
  normalizeSaltKey,
  parseCsv,
  parsePackSize,
} from '../src/lib/referenceCsv.js';
import { auditBillItems, validateAndReconcileBill } from '../src/lib/billAuditEngine.js';
import {
  analyzePrescription,
  checkSaltInteractions,
  findStrictGenericEquivalent,
  lookupBrandInDatabase,
} from '../src/lib/substitutionEngine.js';
import { extractBillCore } from '../api/ai/extract-bill.js';
import { extractPrescriptionCore } from '../api/ai/extract-prescription.js';
import { validateAllReferenceData } from '../scripts/validateData.js';
import type {
  BrandSaltRow,
  CghsPmjayRateRow,
  InteractionRow,
  JanAushadhiRow,
  NppaCeilingRow,
} from '../src/lib/referenceTypes.js';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

// Synthetic in-memory test fixtures ONLY (never placed in data/reference/)
const TEST_NPPA: NppaCeilingRow[] = [
  {
    formulation: 'Paracetamol 500mg Tablet',
    salt_composition: 'Paracetamol',
    strength: '500 mg',
    dosage_form: 'Tablet',
    unit: '1 tablet',
    ceiling_price: 1.0,
    order_notification: 'SYNTH-TEST-01',
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/nppa',
    version: 'test-v1',
    license: 'Test',
  },
];

const TEST_RATES: CghsPmjayRateRow[] = [
  {
    procedure_name: 'Laparoscopic Cholecystectomy',
    code: 'PROC-001',
    rate: 32000,
    scheme: 'CGHS',
    tier_or_nabh_status: 'NABH',
    version: 'test-v1',
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/cghs',
    license: 'Test',
  },
];

const TEST_BRANDS: BrandSaltRow[] = [
  {
    brand_name: 'TestAmoxClav 625',
    manufacturer: 'Test Pharma',
    salt_composition: 'Amoxicillin + Clavulanic Acid',
    strength: '500 mg + 125 mg',
    dosage_form: 'Tablet',
    pack_size: '10 tablets',
    mrp: 200,
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/brands',
    version: 'test-v1',
    license: 'Test',
  },
  {
    brand_name: 'TestPara 650',
    manufacturer: 'Test Pharma',
    salt_composition: 'Acetaminophen',
    strength: '650 mg',
    dosage_form: 'Tablet',
    pack_size: '15 tablets',
    mrp: 30,
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/brands',
    version: 'test-v1',
    license: 'Test',
  },
];

const TEST_GENERICS: JanAushadhiRow[] = [
  {
    product_name: 'Generic Amox+Clav 500/125 Tab',
    salt_composition: 'Clavulanic Acid + Amoxicillin',
    strength: '125 mg + 500 mg',
    dosage_form: 'Tablet',
    pack_size: '6 tablets',
    price_mrp: 36,
    product_code: 'JA-TEST-01',
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/ja',
    version: 'test-v1',
    license: 'Test',
  },
  {
    // Different strength — must NEVER match 650 mg
    product_name: 'Generic Paracetamol 500 Tab',
    salt_composition: 'Paracetamol',
    strength: '500 mg',
    dosage_form: 'Tablet',
    pack_size: '10 tablets',
    price_mrp: 10,
    product_code: 'JA-TEST-02',
    effective_date: '2026-01-01',
    source_name: 'Test Fixture',
    source_url: 'https://example.org/ja',
    version: 'test-v1',
    license: 'Test',
  },
];

// 22 synthetic interaction pairs for bidirectional unit testing
const TEST_PAIRS: Array<[string, string, 'major' | 'moderate' | 'minor']> = [
  ['warfarin', 'aspirin', 'major'],
  ['warfarin', 'ibuprofen', 'major'],
  ['metformin', 'contrast media', 'major'],
  ['sildenafil', 'nitroglycerin', 'major'],
  ['atorvastatin', 'clarithromycin', 'major'],
  ['digoxin', 'amiodarone', 'major'],
  ['lithium', 'ibuprofen', 'major'],
  ['ramipril', 'spironolactone', 'moderate'],
  ['losartan', 'potassium chloride', 'moderate'],
  ['amoxicillin', 'methotrexate', 'major'],
  ['ciprofloxacin', 'theophylline', 'major'],
  ['fluoxetine', 'tramadol', 'major'],
  ['clopidogrel', 'omeprazole', 'moderate'],
  ['levothyroxine', 'calcium carbonate', 'moderate'],
  ['ciprofloxacin', 'antacid', 'moderate'],
  ['telmisartan', 'ibuprofen', 'moderate'],
  ['amlodipine', 'simvastatin', 'moderate'],
  ['pantoprazole', 'methotrexate', 'moderate'],
  ['cetirizine', 'alcohol', 'minor'],
  ['azithromycin', 'domperidone', 'major'],
  ['insulin', 'propranolol', 'moderate'],
  ['paracetamol', 'warfarin', 'moderate'],
];

const TEST_INTERACTIONS: InteractionRow[] = TEST_PAIRS.map(([a, b, sev], idx) => ({
  drugA_salt: a,
  drugB_salt: b,
  severity: sev,
  effect: `Test effect ${idx + 1}`,
  recommendation: `Test recommendation ${idx + 1}`,
  source: 'Test Fixture',
  source_url: 'https://example.org/ix',
  version: 'test-v1',
  license: 'Test',
}));

async function run() {
  await test('normalizes salts, synonyms, strengths, dosage forms, and combinations', () => {
    assert.equal(normalizeSaltKey('Acetaminophen'), normalizeSaltKey('Paracetamol'));
    assert.equal(
      buildStrictFormulationKey('Amoxicillin + Clavulanic Acid', '500 mg + 125 mg', 'Tab'),
      buildStrictFormulationKey('Potassium Clavulanate + Amoxycillin', '125mg + 0.5 g', 'tablets')
    );
    assert.notEqual(
      buildStrictFormulationKey('Paracetamol', '500 mg', 'Tablet'),
      buildStrictFormulationKey('Paracetamol', '650 mg', 'Tablet')
    );
    assert.notEqual(
      buildStrictFormulationKey('Paracetamol', '500 mg', 'Tablet'),
      buildStrictFormulationKey('Paracetamol', '500 mg', 'Syrup')
    );
    assert.equal(normalizeItemName('Tab. Paracetamol 500 mg'), 'tablet paracetamol 500mg');
  });

  await test('parses pack sizes and normalizes unit prices accurately', () => {
    assert.deepEqual(parsePackSize('Strip of 10 tablets'), { quantity: 10, unit: 'tablet' });
    assert.deepEqual(parsePackSize('60 ml'), { quantity: 60, unit: 'ml' });
    assert.equal(parsePackSize('unknown'), null);
    assert.equal(computeUnitPrice(200, '10 tablets'), 20);
    assert.equal(computeUnitPrice(36, '6 tablets'), 6);
    assert.equal(computeUnitPrice(-5, '10 tablets'), null);
  });

  await test('strict substitution matches combinations order-independently and rejects strength mismatch', () => {
    const amox = lookupBrandInDatabase('TestAmoxClav 625', TEST_BRANDS);
    assert.equal(amox.status, 'matched');
    const eq = findStrictGenericEquivalent(amox.brand!, TEST_GENERICS);
    assert.ok(eq);
    assert.equal(eq!.product_code, 'JA-TEST-01');

    const para650 = lookupBrandInDatabase('TestPara 650', TEST_BRANDS);
    assert.equal(para650.status, 'matched');
    assert.equal(findStrictGenericEquivalent(para650.brand!, TEST_GENERICS), null);

    const unknown = lookupBrandInDatabase('CompletelyUnknownBrand999', TEST_BRANDS);
    assert.equal(unknown.status, 'not_in_database');
    assert.equal(unknown.brand, null);
  });

  await test('computes pack-normalized generic savings in code', () => {
    const analysis = analyzePrescription([{ name: 'TestAmoxClav 625', quantityPacks: 2 }], TEST_BRANDS, TEST_GENERICS, []);
    const item = analysis.items[0];
    assert.equal(item.brandUnitPrice, 20);
    assert.equal(item.genericUnitPrice, 6);
    assert.equal(item.savingsPerUnitInr, 14);
    assert.equal(item.savingsPerPackInr, 140);
    assert.equal(item.savingsPercent, 70);
    assert.equal(analysis.totals.brandTotalInr, 400);
    assert.equal(analysis.totals.genericTotalInr, 120);
    assert.equal(analysis.totals.totalSavingsInr, 280);
  });

  await test('computes overcharge math and flags unmatched items honestly', () => {
    const result = auditBillItems(
      {
        hospitalName: 'Test Hosp',
        billDate: '2026-01-01',
        total: 40050,
        items: [
          { name: 'Paracetamol 500 mg Tablet', quantity: 10, unitPrice: 3, amount: 30 },
          { name: 'Laparoscopic Cholecystectomy', quantity: 1, unitPrice: 40000, amount: 40000 },
          { name: 'Mystery Consumable XYZ', quantity: 2, unitPrice: 10, amount: 20 },
        ],
      },
      TEST_NPPA,
      TEST_RATES
    );

    assert.equal(result.items[0].status, 'flagged');
    assert.equal(result.items[0].overchargeInr, 20); // (3 - 1) * 10
    assert.equal(result.items[1].status, 'flagged');
    assert.equal(result.items[1].overchargeInr, 8000); // (40000 - 32000) * 1
    assert.equal(result.items[2].status, 'no_reference');
    assert.equal(result.totals.totalOverchargeInr, 8020);
    assert.equal(result.totals.unmatchedCount, 1);
  });

  await test('reconciliation flags qty*unitPrice and sum!=total mismatches without silently rewriting', () => {
    const rec = validateAndReconcileBill({
      hospitalName: 'Mismatch Hosp',
      billDate: '2026-01-02',
      items: [{ name: 'Paracetamol 500mg Tablet', quantity: 5, unitPrice: 10, amount: 80 }],
      total: 120,
    });
    assert.equal(rec.bill.items[0].amount, 80); // never silently overwritten
    assert.ok(rec.warnings.some((w) => w.type === 'line_math_mismatch'));
    assert.ok(rec.warnings.some((w) => w.type === 'total_mismatch'));
  });

  await test('reconciles CGST/SGST/IGST, discounts, and round-off without false mismatch warnings', () => {
    const exclusiveGst = validateAndReconcileBill({
      hospitalName: 'GST Test Hospital',
      billDate: '2026-11-05',
      gstin: '37AABCG5678H1Z2',
      items: [
        { name: 'Amoxicillin 500mg + Clavulanic Acid 125mg Tablet', quantity: 10, unitPrice: 28, amount: 280 },
        { name: 'Pantoprazole 40mg Tablet', quantity: 10, unitPrice: 14, amount: 140 },
      ],
      subtotal: 420,
      discount: 20,
      cgst: 24,
      sgst: 24,
      roundOff: 0,
      total: 448,
    });
    assert.equal(exclusiveGst.valid, true);
    assert.equal(exclusiveGst.bill.gstTotal, 48);
    assert.equal(exclusiveGst.warnings.length, 0);

    const igstWithRoundOff = validateAndReconcileBill({
      hospitalName: 'IGST Test Hospital',
      billDate: '2026-11-14',
      items: [{ name: 'Coronary Angioplasty', quantity: 1, unitPrice: '1,45,000.00', amount: '1,45,000.00' }],
      igst: 7250,
      discount: 500,
      roundOff: 0,
      total: '1,51,750.00',
    });
    assert.equal(igstWithRoundOff.valid, true);
    assert.equal(igstWithRoundOff.bill.items[0].amount, 145000);
    assert.equal(igstWithRoundOff.warnings.length, 0);

    const inclusiveGst = validateAndReconcileBill({
      hospitalName: 'Inclusive GST Pharmacy',
      billDate: '2026-11-15',
      items: [{ name: 'Paracetamol 500mg Tablet', quantity: 10, unitPrice: 2.24, amount: 22.4 }],
      cgst: 1.2,
      sgst: 1.2,
      roundOff: -0.4,
      total: 22,
    });
    assert.equal(inclusiveGst.warnings.length, 0);
  });

  await test('checks all 22 interaction pairs in BOTH directions (A+B and B+A) and never calls unlisted pairs "safe"', () => {
    assert.ok(TEST_PAIRS.length >= 20);
    for (const [a, b, sev] of TEST_PAIRS) {
      const fwd = checkSaltInteractions([a, b], TEST_INTERACTIONS);
      assert.equal(fwd.length, 1);
      assert.equal(fwd[0].status, 'interaction_found');
      assert.equal(fwd[0].severity, sev);

      const rev = checkSaltInteractions([b, a], TEST_INTERACTIONS);
      assert.equal(rev.length, 1);
      assert.equal(rev[0].status, 'interaction_found');
      assert.equal(rev[0].severity, sev);
    }

    const unlisted = checkSaltInteractions(['vitamin c', 'zinc'], TEST_INTERACTIONS);
    assert.equal(unlisted[0].status, 'no_known_interaction');
    assert.equal(unlisted[0].message, 'No known interaction in our database');
    assert.ok(!unlisted[0].message.toLowerCase().includes('safe'));
  });

  await test('handles corrupt, empty, unsupported, and oversized file uploads safely', async () => {
    const badMime = await extractBillCore('text/plain', Buffer.from('hello world hello world').toString('base64'));
    assert.equal(badMime.status, 400);

    const emptyBill = await extractBillCore('application/pdf', '');
    assert.equal(emptyBill.status, 400);

    const tinyCorrupt = await extractBillCore('image/jpeg', Buffer.from('abc').toString('base64'));
    assert.equal(tinyCorrupt.status, 400);

    const huge = Buffer.alloc(6 * 1024 * 1024 + 100, 1).toString('base64');
    const oversized = await extractBillCore('image/png', huge);
    assert.equal(oversized.status, 413);

    const badRx = await extractPrescriptionCore('text/plain', Buffer.from('hello world hello world').toString('base64'));
    assert.equal(badRx.status, 400);

    const oversizedRx = await extractPrescriptionCore('image/jpeg', huge);
    assert.equal(oversizedRx.status, 413);
  });

  await test('handles CSV quotes cleanly and validateData fails loudly with row numbers', () => {
    const parsed = parseCsv('a,b\n"hello, world","say ""hi"""\n');
    assert.equal(parsed.rows[0].values.a, 'hello, world');
    assert.equal(parsed.rows[0].values.b, 'say "hi"');

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sushriq-val-'));
    try {
      fs.writeFileSync(path.join(tmp, 'nppa_ceiling_prices.csv'), 'formulation,salt_composition,strength,dosage_form,unit,ceiling_price,order_notification,effective_date,source_name,source_url,version,license\nBad,Salt,500 mg,Tablet,1 tablet,-5,SO-1,2026-01-01,Src,https://example.org,v1,Lic\n');
      fs.writeFileSync(path.join(tmp, 'cghs_pmjay_rates.csv'), 'procedure_name,code,rate,scheme,tier_or_nabh_status,version,effective_date,source_name,source_url,license\n');
      fs.writeFileSync(path.join(tmp, 'brand_salt_map.csv'), 'brand_name,manufacturer,salt_composition,strength,dosage_form,pack_size,mrp,effective_date,source_name,source_url,version,license\n');
      fs.writeFileSync(path.join(tmp, 'jan_aushadhi_products.csv'), 'product_name,salt_composition,strength,dosage_form,pack_size,price_mrp,product_code,effective_date,source_name,source_url,version,license\n');
      fs.writeFileSync(path.join(tmp, 'interactions.csv'), 'drugA_salt,drugB_salt,severity,effect,recommendation,source,source_url,version,license\nA,B,extreme,eff,rec,src,https://example.org,v1,Lic\n');

      const res = validateAllReferenceData(tmp);
      const allErrs = res.flatMap((r) => r.errors);
      assert.ok(allErrs.some((e) => e.includes('row 2') && e.includes('ceiling_price')));
      assert.ok(allErrs.some((e) => e.includes('row 2') && e.includes('severity')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  if (process.exitCode) {
    process.exit(process.exitCode);
  }
  console.log(`\nALL ${passed} R1/R2 REFERENCE & AUDIT TESTS PASSED`);
}

run();
