import {
  buildStrictFormulationKey,
  normalizeItemName,
  stringSimilarity,
} from './referenceCsv.js';
import type { CghsPmjayRateRow, NppaCeilingRow } from './referenceTypes.js';

export interface ExtractedBillItem {
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface ExtractedBillPayload {
  hospitalName: string;
  billDate: string;
  gstin?: string;
  items: ExtractedBillItem[];
  subtotal?: number | null;
  cgst?: number | null;
  sgst?: number | null;
  igst?: number | null;
  gstTotal?: number | null;
  discount?: number | null;
  roundOff?: number | null;
  total: number | null;
}

export interface ReconciliationWarning {
  type: 'line_math_mismatch' | 'total_mismatch' | 'invalid_item';
  itemIndex?: number;
  message: string;
}

export interface BillValidationResult {
  valid: boolean;
  bill: ExtractedBillPayload;
  computedSum: number;
  expectedGrandTotal: number;
  warnings: ReconciliationWarning[];
}

export const MATCH_THRESHOLD = 0.8;
const ROUNDING_TOLERANCE_INR = 1.0;

function toOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = typeof val === 'string' ? val.replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '') : val;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
}

function toPositiveOrZero(val: unknown): number {
  const n = toOptionalNumber(val);
  return n !== null && n > 0 ? n : 0;
}

/**
 * Validates extracted bill JSON strictly in code, reconciling CGST/SGST/IGST,
 * discounts, and round-off WITHOUT silently rewriting amounts.
 */
export function validateAndReconcileBill(raw: unknown): BillValidationResult {
  const warnings: ReconciliationWarning[] = [];
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      bill: { hospitalName: '', billDate: '', items: [], total: null },
      computedSum: 0,
      expectedGrandTotal: 0,
      warnings: [{ type: 'invalid_item', message: 'Bill payload is empty or invalid JSON object.' }],
    };
  }

  const obj = raw as Record<string, unknown>;
  const hospitalName = typeof obj.hospitalName === 'string' ? obj.hospitalName.trim().slice(0, 160) : '';
  const billDate = typeof obj.billDate === 'string' ? obj.billDate.trim().slice(0, 32) : '';
  const gstin = typeof obj.gstin === 'string' ? obj.gstin.trim().slice(0, 24) : '';
  const subtotal = toOptionalNumber(obj.subtotal);
  const cgst = toPositiveOrZero(obj.cgst);
  const sgst = toPositiveOrZero(obj.sgst);
  const igst = toPositiveOrZero(obj.igst);
  const explicitGstTotal = toOptionalNumber(obj.gstTotal);
  const gstTotal = explicitGstTotal !== null && explicitGstTotal >= 0
    ? explicitGstTotal
    : Number((cgst + sgst + igst).toFixed(2));
  const discount = toPositiveOrZero(obj.discount);
  const roundOff = toOptionalNumber(obj.roundOff) ?? 0;

  const statedTotalRaw = toOptionalNumber(obj.total);
  const statedTotal = statedTotalRaw !== null && statedTotalRaw > 0 ? statedTotalRaw : null;

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: ExtractedBillItem[] = [];

  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      warnings.push({ type: 'invalid_item', itemIndex: idx, message: `Row ${idx + 1} is not a valid object.` });
      return;
    }
    const r = entry as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim().slice(0, 180) : '';
    const quantity = toOptionalNumber(r.quantity) ?? NaN;
    const unitPrice = toOptionalNumber(r.unitPrice) ?? NaN;
    const amount = toOptionalNumber(r.amount) ?? NaN;

    if (!name) {
      warnings.push({ type: 'invalid_item', itemIndex: idx, message: `Row ${idx + 1} is missing an item name.` });
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      warnings.push({ type: 'invalid_item', itemIndex: idx, message: `"${name}" has invalid quantity (must be > 0).` });
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      warnings.push({ type: 'invalid_item', itemIndex: idx, message: `"${name}" has invalid unit price (must be > 0).` });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      warnings.push({ type: 'invalid_item', itemIndex: idx, message: `"${name}" has invalid amount (must be > 0).` });
      return;
    }

    const expectedAmount = Number((quantity * unitPrice).toFixed(2));
    const tol = Math.max(ROUNDING_TOLERANCE_INR, expectedAmount * 0.01);
    if (Math.abs(expectedAmount - amount) > tol) {
      warnings.push({
        type: 'line_math_mismatch',
        itemIndex: idx,
        message: `"${name}": ${quantity} × ₹${unitPrice.toFixed(2)} = ₹${expectedAmount.toFixed(2)}, but bill shows ₹${amount.toFixed(2)}. Please verify.`,
      });
    }

    items.push({
      name,
      quantity: Number(quantity.toFixed(4)),
      unitPrice: Number(unitPrice.toFixed(2)),
      amount: Number(amount.toFixed(2)),
    });
  });

  const computedSum = Number(items.reduce((acc, it) => acc + it.amount, 0).toFixed(2));
  // Expected payable total handles both GST-exclusive (sum + gst - discount + roundOff)
  // and GST-inclusive (sum - discount + roundOff) invoice formats.
  const expectedExclusive = Number((computedSum + gstTotal - discount + roundOff).toFixed(2));
  const expectedInclusive = Number((computedSum - discount + roundOff).toFixed(2));
  let expectedGrandTotal = gstTotal > 0 ? expectedExclusive : expectedInclusive;

  if (statedTotal !== null && items.length > 0) {
    const tol = Math.max(ROUNDING_TOLERANCE_INR, statedTotal * 0.01);
    const matchesExclusive = Math.abs(expectedExclusive - statedTotal) <= tol;
    const matchesInclusive = gstTotal > 0 && Math.abs(expectedInclusive - statedTotal) <= tol;
    if (matchesInclusive && !matchesExclusive) {
      expectedGrandTotal = expectedInclusive;
    } else if (!matchesExclusive && !matchesInclusive) {
      const detail =
        gstTotal > 0 || discount > 0 || roundOff !== 0
          ? ` (items ₹${computedSum.toFixed(2)} + GST ₹${gstTotal.toFixed(2)} − discount ₹${discount.toFixed(2)} + round-off ₹${roundOff.toFixed(2)} = ₹${expectedExclusive.toFixed(2)})`
          : '';
      warnings.push({
        type: 'total_mismatch',
        message: `Sum of line items (₹${computedSum.toFixed(2)})${detail} does not match stated bill total (₹${statedTotal.toFixed(2)}). Please review before auditing.`,
      });
    }
  }

  return {
    valid: items.length > 0,
    bill: {
      hospitalName,
      billDate,
      ...(gstin ? { gstin } : {}),
      items,
      subtotal,
      cgst,
      sgst,
      igst,
      gstTotal,
      discount,
      roundOff,
      total: statedTotal,
    },
    computedSum,
    expectedGrandTotal,
    warnings,
  };
}

export type AuditItemStatus = 'flagged' | 'ok' | 'no_reference';

export interface AuditedBillItem {
  name: string;
  quantity: number;
  billedUnitPrice: number;
  billedAmount: number;
  status: AuditItemStatus;
  matchType: 'exact_nppa' | 'fuzzy_nppa' | 'exact_scheme' | 'fuzzy_scheme' | 'none';
  confidence: number;
  referenceName: string | null;
  referenceUnitPrice: number | null;
  referenceSource: string | null;
  referenceVersion: string | null;
  referenceUrl: string | null;
  referenceEffectiveDate: string | null;
  diffUnitInr: number;
  overchargeInr: number;
  diffPercent: number;
}

export interface BillAuditResult {
  hospitalName: string;
  billDate: string;
  auditedAt: string;
  items: AuditedBillItem[];
  totals: {
    totalBilledInr: number;
    totalReferenceMatchedInr: number;
    totalOverchargeInr: number;
    flaggedCount: number;
    okCount: number;
    unmatchedCount: number;
  };
  warnings: ReconciliationWarning[];
}

export function matchItemToNppa(
  itemName: string,
  nppaRows: NppaCeilingRow[]
): { row: NppaCeilingRow; matchType: 'exact_nppa' | 'fuzzy_nppa'; confidence: number } | null {
  if (nppaRows.length === 0) return null;
  const normItem = normalizeItemName(itemName);
  if (!normItem) return null;

  // Attempt strict formulation key match if user provides "salt | strength | form"
  const parts = itemName.split('|').map((p) => p.trim());
  if (parts.length === 3) {
    const strictKey = buildStrictFormulationKey(parts[0], parts[1], parts[2]);
    if (strictKey) {
      const hit = nppaRows.find(
        (r) => buildStrictFormulationKey(r.salt_composition, r.strength, r.dosage_form) === strictKey
      );
      if (hit) return { row: hit, matchType: 'exact_nppa', confidence: 1 };
    }
  }

  // Exact normalized formulation / salt+strength+form match
  for (const row of nppaRows) {
    const candidateA = normalizeItemName(row.formulation);
    const candidateB = normalizeItemName(`${row.salt_composition} ${row.strength} ${row.dosage_form}`);
    if (normItem === candidateA || normItem === candidateB) {
      return { row, matchType: 'exact_nppa', confidence: 1 };
    }
  }

  // Fuzzy match ONLY above threshold
  let best: { row: NppaCeilingRow; score: number } | null = null;
  for (const row of nppaRows) {
    const s1 = stringSimilarity(itemName, row.formulation);
    const s2 = stringSimilarity(itemName, `${row.salt_composition} ${row.strength} ${row.dosage_form}`);
    const score = Math.max(s1, s2);
    if (score >= MATCH_THRESHOLD && (!best || score > best.score)) {
      best = { row, score };
    }
  }
  return best ? { row: best.row, matchType: 'fuzzy_nppa', confidence: best.score } : null;
}

export function matchItemToSchemeRate(
  itemName: string,
  rateRows: CghsPmjayRateRow[]
): { row: CghsPmjayRateRow; matchType: 'exact_scheme' | 'fuzzy_scheme'; confidence: number } | null {
  if (rateRows.length === 0) return null;
  const normItem = normalizeItemName(itemName);
  if (!normItem) return null;

  for (const row of rateRows) {
    const normCode = normalizeItemName(row.code);
    const normProc = normalizeItemName(row.procedure_name);
    if (normItem === normProc || (normCode && normItem === normCode)) {
      return { row, matchType: 'exact_scheme', confidence: 1 };
    }
  }

  let best: { row: CghsPmjayRateRow; score: number } | null = null;
  for (const row of rateRows) {
    const score = stringSimilarity(itemName, row.procedure_name);
    if (score >= MATCH_THRESHOLD && (!best || score > best.score)) {
      best = { row, score };
    }
  }
  return best ? { row: best.row, matchType: 'fuzzy_scheme', confidence: best.score } : null;
}

/**
 * Computes deterministic audit against NPPA ceiling prices and CGHS/PM-JAY rates.
 * Formula: overcharge = max(0, billed unit price - reference ceiling) * quantity
 */
export function auditBillItems(
  bill: ExtractedBillPayload,
  nppaRows: NppaCeilingRow[],
  rateRows: CghsPmjayRateRow[],
  warnings: ReconciliationWarning[] = [],
  nowIso = new Date().toISOString()
): BillAuditResult {
  let totalBilledInr = 0;
  let totalReferenceMatchedInr = 0;
  let totalOverchargeInr = 0;
  let flaggedCount = 0;
  let okCount = 0;
  let unmatchedCount = 0;

  const items: AuditedBillItem[] = bill.items.map((item) => {
    const billedAmount = Number((item.amount > 0 ? item.amount : item.quantity * item.unitPrice).toFixed(2));
    totalBilledInr += billedAmount;

    const nppaHit = matchItemToNppa(item.name, nppaRows);
    const schemeHit = nppaHit ? null : matchItemToSchemeRate(item.name, rateRows);

    if (nppaHit) {
      const refUnit = nppaHit.row.ceiling_price;
      const diffUnit = Number((item.unitPrice - refUnit).toFixed(2));
      const overcharge = Number((Math.max(0, item.unitPrice - refUnit) * item.quantity).toFixed(2));
      const diffPct = refUnit > 0 ? Number((((item.unitPrice - refUnit) / refUnit) * 100).toFixed(1)) : 0;
      const isFlagged = overcharge > 0.01;
      totalReferenceMatchedInr += refUnit * item.quantity;
      totalOverchargeInr += overcharge;
      if (isFlagged) flaggedCount++;
      else okCount++;

      return {
        name: item.name,
        quantity: item.quantity,
        billedUnitPrice: item.unitPrice,
        billedAmount,
        status: isFlagged ? 'flagged' : 'ok',
        matchType: nppaHit.matchType,
        confidence: nppaHit.confidence,
        referenceName: nppaHit.row.formulation,
        referenceUnitPrice: refUnit,
        referenceSource: `${nppaHit.row.source_name} (${nppaHit.row.order_notification})`,
        referenceVersion: nppaHit.row.version,
        referenceUrl: nppaHit.row.source_url,
        referenceEffectiveDate: nppaHit.row.effective_date,
        diffUnitInr: diffUnit,
        overchargeInr: overcharge,
        diffPercent: diffPct,
      };
    }

    if (schemeHit) {
      const refUnit = schemeHit.row.rate;
      const diffUnit = Number((item.unitPrice - refUnit).toFixed(2));
      const overcharge = Number((Math.max(0, item.unitPrice - refUnit) * item.quantity).toFixed(2));
      const diffPct = refUnit > 0 ? Number((((item.unitPrice - refUnit) / refUnit) * 100).toFixed(1)) : 0;
      const isFlagged = overcharge > 0.01;
      totalReferenceMatchedInr += refUnit * item.quantity;
      totalOverchargeInr += overcharge;
      if (isFlagged) flaggedCount++;
      else okCount++;

      return {
        name: item.name,
        quantity: item.quantity,
        billedUnitPrice: item.unitPrice,
        billedAmount,
        status: isFlagged ? 'flagged' : 'ok',
        matchType: schemeHit.matchType,
        confidence: schemeHit.confidence,
        referenceName: `${schemeHit.row.procedure_name} (${schemeHit.row.code})`,
        referenceUnitPrice: refUnit,
        referenceSource: `${schemeHit.row.scheme} — ${schemeHit.row.source_name} (${schemeHit.row.tier_or_nabh_status})`,
        referenceVersion: schemeHit.row.version,
        referenceUrl: schemeHit.row.source_url,
        referenceEffectiveDate: schemeHit.row.effective_date,
        diffUnitInr: diffUnit,
        overchargeInr: overcharge,
        diffPercent: diffPct,
      };
    }

    unmatchedCount++;
    return {
      name: item.name,
      quantity: item.quantity,
      billedUnitPrice: item.unitPrice,
      billedAmount,
      status: 'no_reference',
      matchType: 'none',
      confidence: 0,
      referenceName: null,
      referenceUnitPrice: null,
      referenceSource: null,
      referenceVersion: null,
      referenceUrl: null,
      referenceEffectiveDate: null,
      diffUnitInr: 0,
      overchargeInr: 0,
      diffPercent: 0,
    };
  });

  return {
    hospitalName: bill.hospitalName || 'Not specified',
    billDate: bill.billDate || 'Not specified',
    auditedAt: nowIso,
    items,
    totals: {
      totalBilledInr: Number(totalBilledInr.toFixed(2)),
      totalReferenceMatchedInr: Number(totalReferenceMatchedInr.toFixed(2)),
      totalOverchargeInr: Number(totalOverchargeInr.toFixed(2)),
      flaggedCount,
      okCount,
      unmatchedCount,
    },
    warnings,
  };
}
