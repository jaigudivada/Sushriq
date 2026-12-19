import {
  validateAndReconcileBill,
  type AuditedBillItem,
  type BillAuditResult,
  type ExtractedBillItem,
  type ExtractedBillPayload,
  type ReconciliationWarning,
} from './billAuditEngine';
import { normalizeItemName } from './referenceCsv';
import {
  MEDICINE_PRICE_DATABASE,
  PROCEDURE_PRICING_DATABASE,
  type ProcedureCostItem,
} from './healthcareSolutionsData';
import collectedPrices from '../../data/collected-prices.json';

export interface OnlineComparisonInfo {
  label: string;
  unitPrice: number;
  sourceName: string;
  sourceUrl: string | null;
  diffUnitInr: number;
  diffPercent: number;
}

export interface EnrichedAuditedBillItem extends AuditedBillItem {
  onlineComparison?: OnlineComparisonInfo | null;
}

export interface EnrichedBillAuditResult extends Omit<BillAuditResult, 'items'> {
  items: EnrichedAuditedBillItem[];
  gstin?: string;
  subtotal?: number | null;
  cgst?: number;
  sgst?: number;
  igst?: number;
  gstTotal?: number;
  discount?: number;
  roundOff?: number;
  statedTotal?: number | null;
  extractionMethod?: string;
}

const PROCEDURE_KEYWORDS: Array<[string, string[]]> = [
  ['proc-cholecystectomy', ['cholecystectomy', 'gall bladder', 'gallbladder']],
  ['proc-knee-replacement', ['knee replacement', 'tkr', 'total knee']],
  ['proc-cesarean-section', ['cesarean', 'caesarean', 'lscs', 'c section', 'c-section']],
  ['proc-angioplasty', ['angioplasty', 'ptca']],
  ['proc-cataract', ['cataract', 'phaco', 'phacoemulsification']],
  ['proc-mri-contrast', ['mri', 'magnetic resonance']],
];

function findOnlineComparison(
  itemName: string,
  billedUnitPrice: number
): OnlineComparisonInfo | null {
  const norm = normalizeItemName(itemName);
  const procMap = (collectedPrices as { procedures?: Record<string, any[]> }).procedures || {};
  for (const [procId, kws] of PROCEDURE_KEYWORDS) {
    if (kws.some((k) => norm.includes(k))) {
      const list = procMap[procId];
      if (Array.isArray(list) && list.length > 0) {
        const lowest = list.slice().sort((a, b) => Number(a.price) - Number(b.price))[0];
        const unit = Number(lowest.price);
        if (Number.isFinite(unit) && unit > 0) {
          const diff = Number((billedUnitPrice - unit).toFixed(2));
          return {
            label: `Online hospital benchmark (${lowest.hospitalName}, ${lowest.city})`,
            unitPrice: unit,
            sourceName: `Online price (${String(lowest.checkedAt || '').slice(0, 10)})`,
            sourceUrl: lowest.sourceUrl || null,
            diffUnitInr: diff,
            diffPercent: Number(((diff / unit) * 100).toFixed(1)),
          };
        }
      }
      // Fallback to Sushriq fair procedure benchmark
      const proc = PROCEDURE_PRICING_DATABASE.find((p) => p.id === procId);
      if (proc && proc.fairBenchmarkINR > 0) {
        const unit = proc.fairBenchmarkINR;
        const diff = Number((billedUnitPrice - unit).toFixed(2));
        return {
          label: `Sushriq benchmark: ${proc.name}`,
          unitPrice: unit,
          sourceName: 'Sushriq procedure benchmark',
          sourceUrl: null,
          diffUnitInr: diff,
          diffPercent: Number(((diff / unit) * 100).toFixed(1)),
        };
      }
    }
  }

  // Match against collected medicine prices
  const medMap = (collectedPrices as { medicines?: Record<string, any[]> }).medicines || {};
  for (const med of MEDICINE_PRICE_DATABASE) {
    const brandTok = normalizeItemName(med.brandName).split(' ')[0];
    const saltTok = normalizeItemName(med.genericMolecule).split(' ')[0];
    if ((brandTok.length >= 4 && norm.includes(brandTok)) || (saltTok.length >= 5 && norm.includes(saltTok))) {
      const liveRows = medMap[med.id];
      if (Array.isArray(liveRows) && liveRows.length > 0) {
        const lowest = liveRows.slice().sort((a, b) => Number(a.price) - Number(b.price))[0];
        const unit = Number(lowest.price);
        if (Number.isFinite(unit) && unit > 0) {
          const diff = Number((billedUnitPrice - unit).toFixed(2));
          return {
            label: `${lowest.store}: ${med.brandName} (${med.packSize})`,
            unitPrice: unit,
            sourceName: `Store price (${String(lowest.checkedAt || '').slice(0, 10)})`,
            sourceUrl: lowest.sourceUrl || null,
            diffUnitInr: diff,
            diffPercent: Number(((diff / unit) * 100).toFixed(1)),
          };
        }
      }
      if (med.genericAlternative?.janAushadhiPriceINR > 0) {
        const unit = med.genericAlternative.janAushadhiPriceINR;
        const diff = Number((billedUnitPrice - unit).toFixed(2));
        return {
          label: `Jan Aushadhi pack ref: ${med.genericAlternative.genericName}`,
          unitPrice: unit,
          sourceName: 'Jan Aushadhi estimate',
          sourceUrl: null,
          diffUnitInr: diff,
          diffPercent: Number(((diff / unit) * 100).toFixed(1)),
        };
      }
    }
  }

  return null;
}

function matchCategoryBenchmark(
  itemName: string,
  proc: ProcedureCostItem,
  roomTypeMultiplier: number
): { label: string; cap: number } | null {
  const n = itemName.toLowerCase();
  if (/surgeon|surgery fee|doctor fee|physician/.test(n)) {
    return { label: `${proc.name} — Surgeon/Anesthesia benchmark`, cap: proc.breakdown.surgeonAndAnesthesia };
  }
  if (/anesthes|anaesthes/.test(n)) {
    return { label: `${proc.name} — Surgeon/Anesthesia benchmark`, cap: proc.breakdown.surgeonAndAnesthesia };
  }
  if (/operating theat|\bot\b|operation theat/.test(n)) {
    return { label: `${proc.name} — OT benchmark`, cap: proc.breakdown.operatingTheater };
  }
  if (/room rent|ward charge|bed charge|icu rent|accommodation/.test(n)) {
    return {
      label: `${proc.name} — Room rent benchmark`,
      cap: Math.round(proc.breakdown.roomRentPerDay * roomTypeMultiplier),
    };
  }
  if (/implant|stent|prosthe|lens|iol/.test(n) && proc.breakdown.implantsAndProsthetics > 0) {
    return { label: `${proc.name} — Implant ceiling benchmark`, cap: proc.breakdown.implantsAndProsthetics };
  }
  if (/ppe|consumable|glove|syringe|bandage|gauze|dressing|saline/.test(n)) {
    return { label: `${proc.name} — Consumables benchmark`, cap: proc.breakdown.consumablesAndPPE };
  }
  if (/medicine|tablet|capsule|injection|lab|test|blood|x-ray|ecg|mri|scan|biopsy/.test(n)) {
    return { label: `${proc.name} — Meds & diagnostics benchmark`, cap: proc.breakdown.medsAndDiagnostics };
  }
  return null;
}

/**
 * Pure deterministic client/serverless audit — works even when SQLite is absent (Vercel).
 * Compares against live online benchmarks and Sushriq procedure reference caps.
 */
export function runDeterministicAuditLocal(
  bill: ExtractedBillPayload,
  warnings: ReconciliationWarning[],
  options?: { procedure?: ProcedureCostItem; roomTypeMultiplier?: number; extractionMethod?: string }
): EnrichedBillAuditResult {
  const proc = options?.procedure;
  const mult = options?.roomTypeMultiplier ?? 1;

  let totalBilledInr = 0;
  let totalReferenceMatchedInr = 0;
  let totalOverchargeInr = 0;
  let flaggedCount = 0;
  let okCount = 0;
  let unmatchedCount = 0;

  const items: EnrichedAuditedBillItem[] = bill.items.map((it: ExtractedBillItem) => {
    const billedAmount = Number((it.amount > 0 ? it.amount : it.quantity * it.unitPrice).toFixed(2));
    totalBilledInr += billedAmount;
    const onlineComparison = findOnlineComparison(it.name, it.unitPrice);

    // Pick best reference benchmark: online procedure/medicine price first if exact, else procedure category benchmark
    const catRef = proc ? matchCategoryBenchmark(it.name, proc, mult) : null;
    const useOnlineAsPrimary =
      onlineComparison &&
      (onlineComparison.label.startsWith('Online hospital benchmark') ||
        onlineComparison.label.startsWith('Sushriq benchmark'));

    if (useOnlineAsPrimary && onlineComparison) {
      const refUnit = onlineComparison.unitPrice;
      const diffUnit = Number((it.unitPrice - refUnit).toFixed(2));
      const overcharge = Number((Math.max(0, it.unitPrice - refUnit) * it.quantity).toFixed(2));
      const diffPct = refUnit > 0 ? Number(((diffUnit / refUnit) * 100).toFixed(1)) : 0;
      const isFlagged = overcharge > 0.01;
      totalReferenceMatchedInr += refUnit * it.quantity;
      totalOverchargeInr += overcharge;
      if (isFlagged) flaggedCount++;
      else okCount++;

      return {
        name: it.name,
        quantity: it.quantity,
        billedUnitPrice: it.unitPrice,
        billedAmount,
        status: isFlagged ? 'flagged' : 'ok',
        matchType: 'fuzzy_scheme',
        confidence: 0.9,
        referenceName: onlineComparison.label,
        referenceUnitPrice: refUnit,
        referenceSource: onlineComparison.sourceName,
        referenceVersion: 'live-benchmark',
        referenceUrl: onlineComparison.sourceUrl,
        referenceEffectiveDate: null,
        diffUnitInr: diffUnit,
        overchargeInr: overcharge,
        diffPercent: diffPct,
        onlineComparison,
      };
    }

    if (catRef && catRef.cap > 0) {
      const refUnit = catRef.cap;
      const diffUnit = Number((it.unitPrice - refUnit).toFixed(2));
      const overcharge = Number((Math.max(0, it.unitPrice - refUnit) * it.quantity).toFixed(2));
      const diffPct = refUnit > 0 ? Number(((diffUnit / refUnit) * 100).toFixed(1)) : 0;
      const isFlagged = overcharge > 0.01;
      totalReferenceMatchedInr += refUnit * it.quantity;
      totalOverchargeInr += overcharge;
      if (isFlagged) flaggedCount++;
      else okCount++;

      return {
        name: it.name,
        quantity: it.quantity,
        billedUnitPrice: it.unitPrice,
        billedAmount,
        status: isFlagged ? 'flagged' : 'ok',
        matchType: 'fuzzy_scheme',
        confidence: 0.85,
        referenceName: catRef.label,
        referenceUnitPrice: refUnit,
        referenceSource: 'Sushriq reference cap',
        referenceVersion: 'benchmark-2026',
        referenceUrl: null,
        referenceEffectiveDate: null,
        diffUnitInr: diffUnit,
        overchargeInr: overcharge,
        diffPercent: diffPct,
        onlineComparison,
      };
    }

    unmatchedCount++;
    return {
      name: it.name,
      quantity: it.quantity,
      billedUnitPrice: it.unitPrice,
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
      onlineComparison,
    };
  });

  return {
    hospitalName: bill.hospitalName || 'Not specified',
    billDate: bill.billDate || 'Not specified',
    auditedAt: new Date().toISOString(),
    gstin: bill.gstin,
    subtotal: bill.subtotal ?? null,
    cgst: bill.cgst ?? 0,
    sgst: bill.sgst ?? 0,
    igst: bill.igst ?? 0,
    gstTotal: bill.gstTotal ?? 0,
    discount: bill.discount ?? 0,
    roundOff: bill.roundOff ?? 0,
    statedTotal: bill.total ?? null,
    extractionMethod: options?.extractionMethod,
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

/**
 * Audits an already-extracted bill payload: tries the server reference DB first
 * (NPPA + CGHS/PM-JAY + Jan Aushadhi + online prices), and seamlessly falls back
 * to the deterministic local benchmark engine if running on serverless/offline.
 */
export async function auditExtractedBill(
  payload: ExtractedBillPayload,
  options?: { procedure?: ProcedureCostItem; roomTypeMultiplier?: number; extractionMethod?: string }
): Promise<EnrichedBillAuditResult> {
  const validated = validateAndReconcileBill(payload);

  try {
    const res = await fetch('/api/reference/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validated.bill),
    });
    if (res.ok) {
      const serverData = (await res.json()) as EnrichedBillAuditResult;
      const hasAnyOfficialMatch = serverData.items?.some((it) => it.status !== 'no_reference');
      if (hasAnyOfficialMatch) {
        return {
          ...serverData,
          gstin: validated.bill.gstin,
          subtotal: validated.bill.subtotal ?? null,
          cgst: validated.bill.cgst ?? 0,
          sgst: validated.bill.sgst ?? 0,
          igst: validated.bill.igst ?? 0,
          gstTotal: validated.bill.gstTotal ?? 0,
          discount: validated.bill.discount ?? 0,
          roundOff: validated.bill.roundOff ?? 0,
          statedTotal: validated.bill.total ?? null,
          extractionMethod: options?.extractionMethod,
        };
      }
      // Server succeeded with 0 official NPPA/CGHS rows -> enrich using local benchmark/online engine
      const localResult = runDeterministicAuditLocal(validated.bill, validated.warnings, options);
      return {
        ...localResult,
        items: localResult.items.map((localItem, idx) => ({
          ...localItem,
          onlineComparison: localItem.onlineComparison || serverData.items?.[idx]?.onlineComparison || null,
        })),
      };
    }
  } catch {
    // Fall through to local deterministic engine
  }

  return runDeterministicAuditLocal(validated.bill, validated.warnings, options);
}

/**
 * ONE-STEP automatic upload -> extract -> validate -> audit pipeline.
 * Zero extra user details required!
 */
export async function extractAndAutoAuditBillFile(
  file: File,
  options?: { procedure?: ProcedureCostItem; roomTypeMultiplier?: number }
): Promise<{
  bill: ExtractedBillPayload;
  audit: EnrichedBillAuditResult;
}> {
  if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
    throw new Error('Unsupported file format. Please upload a PDF, JPG, or PNG bill.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('File exceeds the 6 MB maximum size limit.');
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const comma = s.indexOf(',');
      resolve(comma >= 0 ? s.slice(comma + 1) : s);
    };
    reader.onerror = () => reject(new Error('Could not read the uploaded file.'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/ai/extract-bill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType: file.type, base64Data }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error(data?.error || 'Could not extract items from this bill. You can enter them manually below.');
  }

  const bill: ExtractedBillPayload = {
    hospitalName: data.hospitalName || '',
    billDate: data.billDate || '',
    gstin: data.gstin || '',
    items: data.items,
    subtotal: data.subtotal ?? null,
    cgst: Number(data.cgst || 0),
    sgst: Number(data.sgst || 0),
    igst: Number(data.igst || 0),
    gstTotal: Number(data.gstTotal || 0),
    discount: Number(data.discount || 0),
    roundOff: Number(data.roundOff || 0),
    total: data.total ?? null,
  };

  const audit = await auditExtractedBill(bill, {
    ...options,
    extractionMethod: data.extractionMethod,
  });

  return { bill, audit };
}
