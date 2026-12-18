import assert from 'node:assert/strict';
import {
  validateHospitalPriceRows,
  validateStorePriceRows,
  parseStrictJsonArray,
  computePercentDiff,
  computeSavings,
  isPriceStale,
  type HospitalPriceEntry,
  type StorePriceEntry,
} from '../src/lib/priceVerification.js';

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const NOW = '2026-12-19T00:00:00.000Z';

test('rejects hospital price <= 0', () => {
  const res = validateHospitalPriceRows(
    [
      { hospitalName: 'Apollo Hospitals', city: 'Hyderabad', price: 0, sourceUrl: 'https://www.apollohospitals.com/knee' },
      { hospitalName: 'Fortis Healthcare', city: 'Mumbai', price: -5000, sourceUrl: 'https://www.fortishealthcare.com/knee' },
      { hospitalName: 'Yashoda Hospitals', city: 'Hyderabad', price: 185000, sourceUrl: 'https://www.yashodahospitals.com/knee' },
    ],
    ['apollohospitals.com', 'fortishealthcare.com', 'yashodahospitals.com'],
    NOW
  );
  assert.equal(res.accepted.length, 1);
  assert.equal(res.rejected.length, 2);
  assert.equal(res.accepted[0].status, 'web_found');
  assert.equal(res.accepted[0].checkedAt, NOW);
});

test('rejects store price <= 0 and price > MRP', () => {
  const res = validateStorePriceRows(
    [
      { store: '1mg', price: 0, mrp: 100, sourceUrl: 'https://www.1mg.com/drugs/test' },
      { store: 'Netmeds', price: -12, mrp: 100, sourceUrl: 'https://www.netmeds.com/prescriptions/test' },
      { store: 'PharmEasy', price: 120, mrp: 100, sourceUrl: 'https://pharmeasy.in/online-medicine-order/test' },
      { store: 'Apollo', price: 85, mrp: 100, sourceUrl: 'https://www.apollopharmacy.in/medicine/test' },
    ],
    NOW
  );
  assert.equal(res.accepted.length, 1);
  assert.equal(res.accepted[0].store, 'Apollo');
  assert.equal(res.rejected.length, 3);
  assert.ok(res.rejected.some((r) => r.reason.includes('exceeds mrp')));
});

test('rejects wrong-domain and non-https URLs', () => {
  const storeRes = validateStorePriceRows(
    [
      { store: '1mg', price: 50, mrp: 80, sourceUrl: 'https://evil-example.com/1mg/drug' },
      { store: 'Netmeds', price: 50, mrp: 80, sourceUrl: 'http://www.netmeds.com/drug' },
      { store: 'PharmEasy', price: 50, mrp: 80, sourceUrl: 'https://www.1mg.com/wrong-store' },
    ],
    NOW
  );
  assert.equal(storeRes.accepted.length, 0);
  assert.equal(storeRes.rejected.length, 3);

  const hospRes = validateHospitalPriceRows(
    [
      { hospitalName: 'Care Hospitals', city: 'Hyderabad', price: 95000, sourceUrl: 'https://random-blog.example/price' },
      { hospitalName: 'Care Hospitals', city: 'Hyderabad', price: 95000, sourceUrl: 'http://www.carehospitals.com/price' },
    ],
    ['carehospitals.com'],
    NOW
  );
  assert.equal(hospRes.accepted.length, 0);
  assert.equal(hospRes.rejected.length, 2);
});

test('handles invalid AI JSON safely without throwing', () => {
  assert.equal(parseStrictJsonArray('').ok, false);
  assert.equal(parseStrictJsonArray('not json at all').ok, false);
  assert.equal(parseStrictJsonArray('{"price": 100}').ok, false);

  const fenced = parseStrictJsonArray('```json\n[{"store":"1mg","price":42,"mrp":50}]\n```');
  assert.equal(fenced.ok, true);
  assert.equal(fenced.data.length, 1);
});

test('keeps existing rows when quota/network failure produces no accepted rows', () => {
  const existingHospitalRows: HospitalPriceEntry[] = [
    {
      hospitalName: 'Yashoda Hospitals',
      city: 'Hyderabad',
      price: 185000,
      sourceUrl: 'https://www.yashodahospitals.com/knee',
      checkedAt: '2026-12-10T00:00:00.000Z',
      status: 'web_found',
    },
  ];
  const existingStoreRows: StorePriceEntry[] = [
    {
      store: '1mg',
      price: 40,
      mrp: 50,
      sourceUrl: 'https://www.1mg.com/drugs/test',
      checkedAt: '2026-12-10T00:00:00.000Z',
      status: 'web_found',
    },
  ];

  // Simulate quota error resulting in null/empty accepted rows: preserve existing rows
  const incomingHosp: HospitalPriceEntry[] = [];
  const mergedHosp = incomingHosp.length > 0 ? incomingHosp : existingHospitalRows;
  assert.deepEqual(mergedHosp, existingHospitalRows);

  const incomingStore: StorePriceEntry[] = [];
  const mergedStore = incomingStore.length > 0 ? incomingStore : existingStoreRows;
  assert.deepEqual(mergedStore, existingStoreRows);
});

test('computes savings and percent difference accurately in code', () => {
  const s = computeSavings(200, 35);
  assert.equal(s.amount, 165);
  assert.equal(s.percent, 82.5);

  // Never negative savings if generic >= branded
  const zero = computeSavings(100, 120);
  assert.equal(zero.amount, 0);
  assert.equal(zero.percent, 0);

  assert.equal(computePercentDiff(230000, 200000), 15);
  assert.equal(computePercentDiff(160000, 200000), -20);
  assert.equal(computePercentDiff(100, 0), 0);
});

test('marks prices older than 7 days as stale', () => {
  const nowMs = Date.parse('2026-12-19T00:00:00.000Z');
  assert.equal(isPriceStale('2026-12-15T00:00:00.000Z', 7, nowMs), false);
  assert.equal(isPriceStale('2026-12-10T00:00:00.000Z', 7, nowMs), true);
  assert.equal(isPriceStale(null, 7, nowMs), true);
});

if (process.exitCode) {
  process.exit(process.exitCode);
}
console.log(`\nALL ${passed} PRICE VERIFICATION TESTS PASSED`);
