import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  FileWarning,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Dialog } from '../ui/Dialog';
import { MethodologyPanel } from './MethodologyPanel';
import {
  auditExtractedBill,
  extractAndAutoAuditBillFile,
  type EnrichedBillAuditResult,
} from '../../lib/autoBillAudit';
import {
  buildDetailedBreakdown,
  type RoomTypeOption,
} from '../../lib/procedureBreakdown';
import type { ExtractedBillItem, ExtractedBillPayload } from '../../lib/billAuditEngine';
import type { ProcedureCostItem } from '../../lib/healthcareSolutionsData';

interface BillAuditorSectionProps {
  procedure?: ProcedureCostItem;
  roomTypeMultiplier?: number;
  roomTypeName?: string;
  selectedRoom?: RoomTypeOption | null;
}

const FLOWCHART_STEPS = [
  { id: 'upload', label: 'Bill upload' },
  { id: 'extract', label: 'Items extract' },
  { id: 'compare', label: 'Price comparison' },
  { id: 'highlight', label: 'Overcharged highlight' },
  { id: 'report', label: 'Total extra report' },
] as const;

type AuditFilterStatus = 'all' | 'flagged' | 'ok' | 'no_reference';
type AuditSortOption = 'default' | 'overcharge_desc' | 'billed_desc' | 'diff_pct_desc';

export const BillAuditorSection: React.FC<BillAuditorSectionProps> = ({
  procedure,
  roomTypeMultiplier = 1,
  roomTypeName = 'Standard Shared / Twin Sharing',
  selectedRoom = null,
}) => {
  const [stage, setStage] = useState<'idle' | 'extracting' | 'auditing' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [bill, setBill] = useState<ExtractedBillPayload | null>(null);
  const [audit, setAudit] = useState<EnrichedBillAuditResult | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [itemStatusFilter, setItemStatusFilter] = useState<AuditFilterStatus>('all');
  const [itemSortBy, setItemSortBy] = useState<AuditSortOption>('default');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Automatic 1-click upload -> extract -> audit (NO extra user details required!)
  const handleBillFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setStage('extracting');
    setShowEditor(false);
    setItemStatusFilter('all');
    setItemSortBy('default');
    try {
      const { bill: extracted, audit: result } = await extractAndAutoAuditBillFile(file, {
        procedure,
        roomTypeMultiplier,
        selectedRoom,
      });
      setBill(extracted);
      setAudit(result);
      setStage('done');
    } catch (err: any) {
      setError(err?.message || 'Could not extract items from this bill. You can enter items manually below.');
      if (!bill) {
        setBill({ hospitalName: '', billDate: '', items: [{ name: '', quantity: 1, unitPrice: 0, amount: 0 }], total: null });
      }
      setShowEditor(true);
      setStage('idle');
    }
  };

  // Instant sample bill demo (auto-audits immediately!)
  const handleLoadSampleBill = async () => {
    if (!procedure) return;
    setError(null);
    setStage('auditing');
    setItemStatusFilter('all');
    setItemSortBy('default');
    const detailed = buildDetailedBreakdown(procedure, selectedRoom);
    const pick = (id: string) => detailed.rows.find((r) => r.id === id)?.amount ?? 0;
    const roomRate = selectedRoom ? Math.max(selectedRoom.ratePerDay, 500) : Math.round(pick('room-rent') * roomTypeMultiplier);
    const stays = Math.max(1, Math.ceil(detailed.stayDays || 1));

    const sampleItems: ExtractedBillItem[] = [
      {
        name: `${procedure.name} (Package Base)`,
        quantity: 1,
        unitPrice: Math.round(procedure.fairBenchmarkINR * 1.18),
        amount: Math.round(procedure.fairBenchmarkINR * 1.18),
      },
      {
        name: 'Surgeon Fee',
        quantity: 1,
        unitPrice: Math.round(pick('surgeon') * 1.25),
        amount: Math.round(pick('surgeon') * 1.25),
      },
      {
        name: 'Anesthesia Fee',
        quantity: 1,
        unitPrice: Math.round(pick('anesthesia') * 0.95),
        amount: Math.round(pick('anesthesia') * 0.95),
      },
      {
        name: 'Operating Theater Charges',
        quantity: 1,
        unitPrice: Math.round(pick('ot-tech') * 1.28),
        amount: Math.round(pick('ot-tech') * 1.28),
      },
      ...(pick('icu-fee') > 0
        ? [{
            name: 'ICU / Critical Care Bed Charges',
            quantity: 1,
            unitPrice: Math.round(pick('icu-fee') * 1.4),
            amount: Math.round(pick('icu-fee') * 1.4),
          }]
        : []),
      {
        name: 'Nursing & Ward Care Charges',
        quantity: 1,
        unitPrice: Math.round(Math.max(pick('nursing'), 1000) * 1.15),
        amount: Math.round(Math.max(pick('nursing'), 1000) * 1.15),
      },
      {
        name: 'Surgical PPE & Consumables',
        quantity: 1,
        unitPrice: Math.round(pick('consumables') * 1.45),
        amount: Math.round(pick('consumables') * 1.45),
      },
      {
        name: `Room Rent (${roomTypeName})`,
        quantity: stays,
        unitPrice: Math.round(roomRate * 1.2),
        amount: Math.round(roomRate * 1.2) * stays,
      },
    ];
    const subtotal = sampleItems.reduce((s, i) => s + i.amount, 0);
    const sampleBill: ExtractedBillPayload = {
      hospitalName: 'Sample Multispeciality Hospital',
      billDate: new Date().toISOString().slice(0, 10),
      items: sampleItems,
      subtotal,
      cgst: 0,
      sgst: 0,
      igst: 0,
      gstTotal: 0,
      discount: 0,
      roundOff: 0,
      total: subtotal,
    };
    const result = await auditExtractedBill(sampleBill, {
      procedure,
      roomTypeMultiplier,
      selectedRoom,
      extractionMethod: 'sample_demo',
    });
    setBill(sampleBill);
    setAudit(result);
    setShowEditor(false);
    setStage('done');
  };

  const updateItem = (idx: number, field: keyof ExtractedBillItem, val: string) => {
    setBill((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((it, i) => {
          if (i !== idx) return it;
          if (field === 'name') return { ...it, name: val };
          const n = Number(val);
          return { ...it, [field]: Number.isFinite(n) ? n : 0 };
        }),
      };
    });
  };

  const handleManualAudit = async () => {
    if (!bill) return;
    const validItems = bill.items.filter((i) => i.name.trim() && i.amount > 0);
    if (validItems.length === 0) {
      setError('Add at least one item with a positive amount.');
      return;
    }
    setError(null);
    setStage('auditing');
    try {
      const cleaned = { ...bill, items: validItems };
      const result = await auditExtractedBill(cleaned, { procedure, roomTypeMultiplier, selectedRoom });
      setBill(cleaned);
      setAudit(result);
      setStage('done');
    } catch {
      setError('Unable to run reference audit right now.');
      setStage('idle');
    }
  };

  const disputeText = audit
    ? [
        `FAIR BILLING AUDIT DISPUTE NOTICE`,
        `Date: ${audit.auditedAt.slice(0, 10)}`,
        `Hospital: ${audit.hospitalName}`,
        `Bill Date: ${audit.billDate}`,
        procedure ? `Reference Procedure: ${procedure.name}` : '',
        ``,
        `Total Billed: ₹${audit.totals.totalBilledInr.toLocaleString('en-IN')}`,
        `Total Identified Overcharge: ₹${audit.totals.totalOverchargeInr.toLocaleString('en-IN')}`,
        ``,
        `FLAGGED ITEMS ABOVE REFERENCE BENCHMARK:`,
        ...audit.items
          .filter((i) => i.status === 'flagged')
          .map(
            (i, idx) =>
              `${idx + 1}. ${i.name} — Billed ₹${i.billedUnitPrice.toFixed(2)} x ${i.quantity} vs Ref ₹${i.referenceUnitPrice?.toFixed(2)} (+₹${i.overchargeInr.toFixed(2)}, +${i.diffPercent}%) [${i.referenceSource}]`
          ),
        ``,
        `Note: Reference rates are government/market benchmarks for informational review and do not constitute a legal determination.`,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const handleCopyDispute = () => {
    navigator.clipboard?.writeText(disputeText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const busy = stage === 'extracting' || stage === 'auditing';

  const getStepState = (stepId: (typeof FLOWCHART_STEPS)[number]['id']): 'done' | 'active' | 'pending' => {
    if (stage === 'done') return 'done';
    if (stage === 'extracting') {
      if (stepId === 'upload') return 'done';
      if (stepId === 'extract') return 'active';
      return 'pending';
    }
    if (stage === 'auditing') {
      if (stepId === 'upload' || stepId === 'extract') return 'done';
      if (stepId === 'compare') return 'active';
      return 'pending';
    }
    return stepId === 'upload' ? 'active' : 'pending';
  };

  const displayedAuditItems = audit
    ? audit.items
        .filter((it) => itemStatusFilter === 'all' || it.status === itemStatusFilter)
        .slice()
        .sort((a, b) => {
          if (itemSortBy === 'overcharge_desc') return b.overchargeInr - a.overchargeInr;
          if (itemSortBy === 'billed_desc') return b.billedAmount - a.billedAmount;
          if (itemSortBy === 'diff_pct_desc') return b.diffPercent - a.diffPercent;
          return 0;
        })
    : [];

  return (
    <div className="space-y-4 text-left">
      {showPrintModal && (
        <style>{`
          @media print {
            body * { visibility: hidden !important; }
            #sushriq-printable-audit, #sushriq-printable-audit * { visibility: visible !important; }
            #sushriq-printable-audit { position: fixed !important; inset: 0 !important; background: #fff !important; padding: 24px !important; z-index: 99999 !important; }
            .no-print { display: none !important; }
          }
        `}</style>
      )}

      <Card className="overflow-hidden border-[#E8ECF3]">
        <CardHeader className="pb-3 border-b border-[#E8ECF3]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-[18px] font-semibold text-[#0F172A]">
                Bill Auditor with Reference Pricing
              </CardTitle>
              <p className="text-[13px] text-[#475569] mt-0.5">
                Upload any hospital or pharmacy bill (PDF, JPG, PNG) — items, taxes, and reference price audit run automatically.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={handleBillFileUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4 mr-1.5" />
                )}
                {stage === 'extracting'
                  ? 'Scanning bill...'
                  : stage === 'auditing'
                  ? 'Auditing...'
                  : 'Upload bill'}
              </Button>
              {procedure && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={handleLoadSampleBill}
                >
                  <Sparkles className="w-4 h-4 mr-1.5" />
                  Load sample bill
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          {/* 5-Step Audit Flowchart Strip */}
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {FLOWCHART_STEPS.map((step, idx) => {
                const st = getStepState(step.id);
                return (
                  <React.Fragment key={step.id}>
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors ${
                        st === 'done'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : st === 'active'
                          ? 'bg-[#FFF7ED] border-[#FF5C00]/40 text-[#C2410C]'
                          : 'bg-white border-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      {st === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      ) : st === 'active' && busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF5C00] shrink-0" />
                      ) : (
                        <span
                          className={`w-4 h-4 rounded-full text-[11px] inline-flex items-center justify-center font-semibold shrink-0 ${
                            st === 'active'
                              ? 'bg-[#FF5C00] text-white'
                              : 'bg-[#E2E8F0] text-[#334155]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      )}
                      <span className="whitespace-nowrap">{step.label}</span>
                    </div>
                    {idx < FLOWCHART_STEPS.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-[#94A3B8] shrink-0 hidden sm:inline" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
              <span className="font-medium text-[#334155]">Benchmarks checked:</span>
              <span>NPPA ceiling prices</span>
              <span>&middot; CGHS &amp; PM-JAY eligible beneficiary rates</span>
              <span>&middot; Procedure itemized rates</span>
              <span>&middot; Online hospital/store prices</span>
            </div>
          </div>

          <p className="text-[12px] text-[#64748B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-1.5 rounded-md">
            Privacy notice: Uploaded bills are not stored unless you save them to your profile. Under free-tier terms, uploaded data may be processed externally — use sample or synthetic bills only for demos.
          </p>

          {error && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[12px] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Idle empty state */}
          {!audit && !showEditor && !busy && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="p-8 border-2 border-dashed border-[#CBD5E1] hover:border-[#FF5C00] rounded-xl text-center space-y-2 cursor-pointer transition-colors bg-[#F8FAFC]/60"
            >
              <Upload className="w-6 h-6 text-[#64748B] mx-auto" />
              <div className="text-[14px] font-medium text-[#0F172A]">
                Click to upload a bill PDF or photo — audit runs automatically
              </div>
              <p className="text-[12px] text-[#64748B]">
                No extra details needed. Supports GST invoices, pharmacy receipts, and hospital discharge bills (PDF/JPG/PNG up to 6 MB).
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setBill({
                    hospitalName: '',
                    billDate: '',
                    items: [{ name: '', quantity: 1, unitPrice: 0, amount: 0 }],
                    total: null,
                  });
                  setShowEditor(true);
                }}
                className="text-[12px] text-[#2563EB] hover:underline font-medium bg-transparent border-0 cursor-pointer pt-1"
              >
                Or enter line items manually
              </button>
            </div>
          )}

          {/* Loading state */}
          {busy && (
            <div className="p-8 rounded-xl border border-[#E8ECF3] bg-[#F8FAFC] text-center space-y-2">
              <Loader2 className="w-6 h-6 text-[#FF5C00] animate-spin mx-auto" />
              <div className="text-[13px] font-medium text-[#0F172A]">
                {stage === 'extracting'
                  ? 'Reading bill items, GST, and amounts...'
                  : 'Comparing billed items against reference prices...'}
              </div>
            </div>
          )}

          {/* Automatic Audit Results */}
          {audit && !busy && (
            <div className="space-y-4">
              {/* Bill Header + Tax Metadata */}
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]">
                <div className="space-y-0.5">
                  <div className="font-semibold text-[14px] text-[#0F172A]">
                    {audit.hospitalName}
                  </div>
                  <div className="text-[#475569]">
                    Bill date: {audit.billDate}
                    {audit.gstin ? ` · GSTIN: ${audit.gstin}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[#334155]">
                  {audit.cgst ? <span>CGST ₹{audit.cgst.toFixed(2)}</span> : null}
                  {audit.sgst ? <span>SGST ₹{audit.sgst.toFixed(2)}</span> : null}
                  {audit.igst ? <span>IGST ₹{audit.igst.toFixed(2)}</span> : null}
                  {audit.discount ? <span>Discount −₹{audit.discount.toFixed(2)}</span> : null}
                  {audit.roundOff ? <span>Round-off ₹{audit.roundOff.toFixed(2)}</span> : null}
                  {audit.statedTotal ? (
                    <span className="font-semibold text-[#0F172A]">
                      Total ₹{audit.statedTotal.toLocaleString('en-IN')}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Reconciliation Warnings (e.g., qty * rate != amount) */}
              {audit.warnings.length > 0 && (
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 text-[12px] space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    Bill math / reconciliation warnings ({audit.warnings.length})
                  </div>
                  {audit.warnings.map((w, idx) => (
                    <div key={idx}>&bull; {w.message}</div>
                  ))}
                </div>
              )}

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                  <span className="text-[#64748B] block">Total billed</span>
                  <span className="font-mono text-[16px] font-bold text-[#0F172A]">
                    ₹{audit.totals.totalBilledInr.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                  <span className="text-red-700 block">Overcharge found</span>
                  <span className="font-mono text-[16px] font-bold text-red-800">
                    ₹{audit.totals.totalOverchargeInr.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <span className="text-amber-800 block">Flagged items</span>
                  <span className="font-mono text-[16px] font-bold text-amber-900">
                    {audit.totals.flaggedCount}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-100 border border-slate-200">
                  <span className="text-slate-700 block">No reference found</span>
                  <span className="font-mono text-[16px] font-bold text-slate-900">
                    {audit.totals.unmatchedCount}
                  </span>
                </div>
              </div>

              {/* Audit Item Filter & Sort Bar (left-aligned above ledger) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter audited bill items">
                  {([
                    { id: 'all', label: `All (${audit.items.length})` },
                    { id: 'flagged', label: `Overcharged (${audit.totals.flaggedCount})` },
                    { id: 'ok', label: `Within ref (${audit.totals.okCount})` },
                    { id: 'no_reference', label: `No ref (${audit.totals.unmatchedCount})` },
                  ] as Array<{ id: AuditFilterStatus; label: string }>).map((tab) => {
                    const active = itemStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setItemStatusFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#FF5C00] border-[#FF5C00] text-white'
                            : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <select
                  aria-label="Sort audited bill items"
                  value={itemSortBy}
                  onChange={(e) => setItemSortBy(e.target.value as AuditSortOption)}
                  className="h-8 px-2.5 text-[12px] rounded-md border border-[#E2E8F0] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20"
                >
                  <option value="default">Sort: Bill order</option>
                  <option value="overcharge_desc">Sort: Highest overcharge (₹)</option>
                  <option value="diff_pct_desc">Sort: Highest % above ref</option>
                  <option value="billed_desc">Sort: Highest billed (₹)</option>
                </select>
              </div>

              {/* Itemized Audit Ledger */}
              <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-lg overflow-hidden">
                {displayedAuditItems.length === 0 ? (
                  <div className="p-5 text-center text-[12px] text-[#64748B]">
                    No line items match this filter.
                  </div>
                ) : (
                  displayedAuditItems.map((it, idx) => (
                    <div
                      key={`${it.name}-${idx}`}
                      className={`p-3 text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        it.status === 'flagged' ? 'bg-red-50/60 border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-medium text-[#0F172A] flex flex-wrap items-center gap-1.5">
                          <span>{it.name}</span>
                          <span className="text-[11px] font-normal text-[#64748B]">
                            (Qty {it.quantity} &times; ₹{it.billedUnitPrice.toFixed(2)})
                          </span>
                          {it.status === 'flagged' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-800 uppercase tracking-wide">
                              Overcharged
                            </span>
                          )}
                        </div>
                        {it.status === 'no_reference' ? (
                          <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            No reference found
                          </span>
                        ) : (
                          <div className="text-[11px] text-[#475569] flex flex-wrap items-center gap-1.5">
                            <span>
                              Ref: ₹{it.referenceUnitPrice?.toFixed(2)} &middot; {it.referenceSource}
                            </span>
                            {it.referenceUrl && it.referenceUrl.startsWith('https://') && (
                              <a
                                href={it.referenceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#2563EB] hover:underline font-medium"
                              >
                                Verify on source
                              </a>
                            )}
                          </div>
                        )}
                        {it.onlineComparison && it.referenceName !== it.onlineComparison.label && (
                          <div className="text-[11px] text-[#334155] flex flex-wrap items-center gap-1.5">
                            <span>
                              Compare ({it.onlineComparison.label}): ₹{it.onlineComparison.unitPrice.toFixed(2)}/unit
                            </span>
                            {it.onlineComparison.sourceUrl && it.onlineComparison.sourceUrl.startsWith('https://') && (
                              <a
                                href={it.onlineComparison.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#2563EB] hover:underline font-medium"
                              >
                                Verify
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="sm:text-right font-mono shrink-0">
                        {it.status === 'flagged' && (
                          <div>
                            <span className="text-red-700 font-semibold">
                              +₹{it.overchargeInr.toFixed(2)} ({it.diffPercent > 0 ? '+' : ''}
                              {it.diffPercent}%)
                            </span>
                            <div className="text-[11px] text-[#64748B]">Billed ₹{it.billedAmount.toFixed(2)}</div>
                          </div>
                        )}
                        {it.status === 'ok' && (
                          <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> OK
                          </span>
                        )}
                        {it.status === 'no_reference' && (
                          <span className="text-[#475569]">₹{it.billedAmount.toFixed(2)}</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEditor((v) => !v)}
                  className="text-[12px] text-[#334155] hover:text-[#0F172A] font-medium inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {showEditor ? 'Hide editor' : 'Edit extracted items'}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPrintModal(true)}
                  >
                    <Printer className="w-4 h-4 mr-1.5" /> Printable summary / PDF
                  </Button>
                  {audit.totals.flaggedCount > 0 && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setShowDisputeModal(true)}
                    >
                      <FileWarning className="w-4 h-4 mr-1.5" /> Generate dispute notice
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Optional Editable Review Table (only when user clicks Edit or fallback) */}
          {showEditor && bill && (
            <div className="space-y-2.5 pt-3 border-t border-[#E8ECF3]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  type="text"
                  placeholder="Hospital name"
                  value={bill.hospitalName}
                  onChange={(e) => setBill({ ...bill, hospitalName: e.target.value })}
                  className="text-[13px]"
                />
                <Input
                  type="text"
                  placeholder="Bill date (YYYY-MM-DD)"
                  value={bill.billDate}
                  onChange={(e) => setBill({ ...bill, billDate: e.target.value })}
                  className="text-[13px]"
                />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Stated bill total (₹)"
                  value={bill.total ?? ''}
                  onChange={(e) => setBill({ ...bill, total: e.target.value ? Number(e.target.value) : null })}
                  className="text-[13px]"
                />
              </div>

              {bill.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <div className="sm:col-span-5">
                    <Input
                      type="text"
                      placeholder="Item name"
                      value={it.name}
                      onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      className="text-[13px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min={0.01}
                      step="any"
                      placeholder="Qty"
                      value={it.quantity || ''}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      className="text-[13px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Unit ₹"
                      value={it.unitPrice || ''}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      className="text-[13px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Amount ₹"
                      value={it.amount || ''}
                      onChange={(e) => updateItem(idx, 'amount', e.target.value)}
                      className="text-[13px]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setBill({
                          ...bill,
                          items:
                            bill.items.length === 1
                              ? [{ name: '', quantity: 1, unitPrice: 0, amount: 0 }]
                              : bill.items.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove item"
                      className="p-2 text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setBill({
                      ...bill,
                      items: [...bill.items, { name: '', quantity: 1, unitPrice: 0, amount: 0 }],
                    })
                  }
                >
                  <Plus className="w-4 h-4 mr-1" /> Add line item
                </Button>
                <Button type="button" variant="primary" size="sm" disabled={busy} onClick={handleManualAudit}>
                  Audit bill
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <MethodologyPanel feature="bills" />

      {/* Printable Audit Summary Dialog */}
      <Dialog
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title="Printable Audit Summary"
        maxWidth="lg"
      >
        {audit && (
          <div id="sushriq-printable-audit" className="space-y-4 text-[13px] text-left">
            <div className="border-b border-[#E2E8F0] pb-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <div>
                <div className="font-bold text-[16px] text-[#0F172A]">Sushriq Bill Audit Summary</div>
                <div className="text-[#475569]">Hospital: {audit.hospitalName}</div>
                <div className="text-[#475569]">Bill date: {audit.billDate}</div>
              </div>
              <div className="sm:text-right text-[#475569]">
                <div>Audit date: {audit.auditedAt.slice(0, 10)}</div>
                <div>Total billed: ₹{audit.totals.totalBilledInr.toLocaleString('en-IN')}</div>
                <div>Unmatched items: {audit.totals.unmatchedCount}</div>
              </div>
            </div>

            {audit.warnings.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[12px] space-y-1">
                <div className="font-semibold">Reconciliation warnings:</div>
                {audit.warnings.map((w, idx) => (
                  <div key={idx}>&bull; {w.message}</div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="font-semibold text-[#0F172A]">Flagged items above reference price</div>
              {audit.items.filter((i) => i.status === 'flagged').length === 0 ? (
                <p className="text-[#475569]">No matched items exceeded the reference benchmark.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
                  {audit.items
                    .filter((i) => i.status === 'flagged')
                    .map((i, idx) => (
                      <div key={idx} className="p-2.5 flex justify-between gap-2 text-[12px]">
                        <div>
                          <div className="font-medium text-[#0F172A]">{i.name}</div>
                          <div className="text-[#475569]">
                            Billed ₹{i.billedUnitPrice.toFixed(2)} &times; {i.quantity} vs Ref ₹{i.referenceUnitPrice?.toFixed(2)} ({i.diffPercent > 0 ? '+' : ''}{i.diffPercent}%) &middot; {i.referenceSource}
                          </div>
                        </div>
                        <div className="font-mono font-semibold text-red-700 shrink-0">
                          +₹{i.overchargeInr.toFixed(2)}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <div className="flex justify-between text-[12px] text-[#475569]">
                <span>Matched reference total</span>
                <span className="font-mono">₹{audit.totals.totalReferenceMatchedInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center font-semibold border-t border-[#E2E8F0] pt-1.5">
                <span>Total extra / identified overcharge</span>
                <span className="font-mono text-[16px] text-red-700">
                  ₹{audit.totals.totalOverchargeInr.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#64748B]">
              Disclaimer: Reference rates shown are government and market benchmarks for informational review only and do not constitute a legal determination.
            </p>

            <div className="flex justify-end gap-2 no-print">
              <Button variant="outline" size="sm" onClick={() => setShowPrintModal(false)}>
                Close
              </Button>
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-4 h-4 mr-1.5" /> Print / Save as PDF
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Dispute Notice Dialog */}
      <Dialog
        isOpen={showDisputeModal}
        onClose={() => setShowDisputeModal(false)}
        title="Fair Billing Dispute Notice"
        description="Submit this itemized notice to the Hospital Billing Nodal Officer, National Consumer Helpline (1915), or IRDAI Bima Bharosa."
        maxWidth="lg"
      >
        <div className="space-y-4">
          <pre className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-[12px] text-[#0F172A] whitespace-pre-wrap font-mono leading-relaxed max-h-[50vh] overflow-y-auto">
            {disputeText}
          </pre>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowDisputeModal(false)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={handleCopyDispute} className="inline-flex items-center gap-1.5">
              <ClipboardCopy className="w-4 h-4" />
              {copiedNotice ? 'Copied!' : 'Copy notice text'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
