import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { extractBillCore } from '../api/ai/extract-bill.js';
import { normalizeItemName, parseCsv } from '../src/lib/referenceCsv.js';

const BILLS_DIR = path.resolve(process.cwd(), 'data/eval/bills');
const GT_PATH = path.resolve(process.cwd(), 'data/eval/bills_ground_truth.csv');
const OUT_PATH = path.resolve(process.cwd(), 'data/eval/bills_eval_result.json');
const TARGET_PCT = 85;

function inferMime(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.png') return 'image/png';
  return 'image/jpeg';
}

async function main() {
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
      reason: 'data/eval/bills_ground_truth.csv has 0 rows. Supply 15 bills + ground truth to measure.',
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');
    console.log('[eval:bills] NOT MEASURED —', out.reason);
    return;
  }

  const byBill = new Map<string, Array<{ name: string; quantity: number; amount: number }>>();
  for (const r of gtRows) {
    const file = (r.bill_file || '').trim();
    if (!file) continue;
    if (!byBill.has(file)) byBill.set(file, []);
    byBill.get(file)!.push({
      name: (r.item_name || '').trim(),
      quantity: Number(r.quantity || 1),
      amount: Number(r.amount || 0),
    });
  }

  let totalItems = 0;
  let correctItems = 0;
  const perBill: Array<{ file: string; total: number; correct: number; accuracyPct: number; error?: string }> = [];
  const misses: Array<{ file: string; expectedName: string; expectedAmount: number; reason: string }> = [];

  for (const [file, expectedList] of byBill.entries()) {
    const fullPath = path.join(BILLS_DIR, file);
    if (!fs.existsSync(fullPath)) {
      perBill.push({ file, total: expectedList.length, correct: 0, accuracyPct: 0, error: 'File missing' });
      totalItems += expectedList.length;
      expectedList.forEach((e) => misses.push({ file, expectedName: e.name, expectedAmount: e.amount, reason: 'Bill file missing' }));
      continue;
    }

    const base64 = fs.readFileSync(fullPath).toString('base64');
    const res = await extractBillCore(inferMime(file), base64);
    const extracted: Array<{ name: string; amount: number }> =
      res.status === 200 && Array.isArray((res.body as any).items) ? (res.body as any).items : [];

    const used = new Set<number>();
    let billCorrect = 0;

    for (const exp of expectedList) {
      totalItems++;
      const expNorm = normalizeItemName(exp.name);
      const matchIdx = extracted.findIndex(
        (it, idx) =>
          !used.has(idx) &&
          normalizeItemName(it.name) === expNorm &&
          Number(it.amount) === Number(exp.amount)
      );
      if (matchIdx >= 0) {
        used.add(matchIdx);
        billCorrect++;
        correctItems++;
      } else {
        misses.push({
          file,
          expectedName: exp.name,
          expectedAmount: exp.amount,
          reason: res.status === 200 ? 'No exact normalized-name + exact-amount match' : String((res.body as any).error || 'Extraction error'),
        });
      }
    }

    perBill.push({
      file,
      total: expectedList.length,
      correct: billCorrect,
      accuracyPct: expectedList.length > 0 ? Number(((billCorrect / expectedList.length) * 100).toFixed(1)) : 0,
    });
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
    perBill,
    misses,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');

  console.log(`[eval:bills] Overall item-level accuracy: ${accuracyPct}% (${correctItems}/${totalItems}) — target >= ${TARGET_PCT}% => ${passed ? 'PASS' : 'FAIL'}`);
  perBill.forEach((b) => console.log(`  - ${b.file}: ${b.accuracyPct}% (${b.correct}/${b.total})${b.error ? ` [${b.error}]` : ''}`));
  if (misses.length > 0) {
    console.log(`  Misses (${misses.length}):`);
    misses.forEach((m) => console.log(`    * ${m.file} | ${m.expectedName} (₹${m.expectedAmount}) — ${m.reason}`));
  }
}

main();
