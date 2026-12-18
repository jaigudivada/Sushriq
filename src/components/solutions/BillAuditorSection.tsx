import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileWarning,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import GlideSelect from '../ui/GlideSelect';
import type { ProcedureCostItem } from '../../lib/healthcareSolutionsData';

export type BillCategoryKey =
  | 'surgeonAndAnesthesia'
  | 'operatingTheater'
  | 'roomRentPerDay'
  | 'implantsAndProsthetics'
  | 'consumablesAndPPE'
  | 'medsAndDiagnostics'
  | 'other';

interface AuditLineItem {
  id: string;
  category: BillCategoryKey;
  description: string;
  billedAmount: number;
}

interface BillAuditorSectionProps {
  procedure: ProcedureCostItem;
  roomTypeMultiplier: number;
  roomTypeName: string;
}

const CATEGORY_OPTIONS: { value: BillCategoryKey; label: string; rule: string; maxTolerancePct: number }[] = [
  {
    value: 'surgeonAndAnesthesia',
    label: 'Surgeon & Anesthesia Fees',
    rule: 'Standardized Package Fee Reference',
    maxTolerancePct: 15,
  },
  {
    value: 'operatingTheater',
    label: 'Operating Theater & Technology',
    rule: 'NABH Tier OT Reference Benchmark',
    maxTolerancePct: 15,
  },
  {
    value: 'roomRentPerDay',
    label: 'Room Rent & Nursing',
    rule: 'Room Category Tariff Cap',
    maxTolerancePct: 10,
  },
  {
    value: 'implantsAndProsthetics',
    label: 'Implants / Stents / Prosthetics',
    rule: 'NPPA Statutory Ceiling Order',
    maxTolerancePct: 5,
  },
  {
    value: 'consumablesAndPPE',
    label: 'Consumables & Surgical PPE',
    rule: '10% Consumable Markup Ceiling',
    maxTolerancePct: 10,
  },
  {
    value: 'medsAndDiagnostics',
    label: 'Meds & Diagnostics',
    rule: 'DPCO MRP & Standard Lab Cap',
    maxTolerancePct: 15,
  },
  {
    value: 'other',
    label: 'Other / Unbundled Fee',
    rule: 'Anti-Unbundling Fair Billing Rule',
    maxTolerancePct: 0,
  },
];

function getReferenceCap(
  procedure: ProcedureCostItem,
  category: BillCategoryKey,
  roomTypeMultiplier: number
): number {
  if (category === 'other') return 0;
  if (category === 'roomRentPerDay') {
    return Math.round(procedure.breakdown.roomRentPerDay * roomTypeMultiplier);
  }
  return procedure.breakdown[category] || 0;
}

export const BillAuditorSection: React.FC<BillAuditorSectionProps> = ({
  procedure,
  roomTypeMultiplier,
  roomTypeName,
}) => {
  const [category, setCategory] = useState<BillCategoryKey>('consumablesAndPPE');
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [items, setItems] = useState<AuditLineItem[]>([]);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleBillFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setExtractError(null);
    setExtracting(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const comma = result.indexOf(',');
          resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/ai/extract-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, base64Data }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.items)) {
        setExtractError(
          data?.error || 'Could not extract line items automatically. You can type them manually below.'
        );
        return;
      }
      if (data.items.length === 0) {
        setExtractError('No billed line items were detected in that file. Please enter them manually below.');
        return;
      }
      setItems((prev) => [
        ...prev,
        ...data.items.map((it: any, idx: number) => ({
          id: `bill-${Date.now()}-${idx}`,
          category: it.category as BillCategoryKey,
          description: it.description,
          billedAmount: Number(it.billedAmount),
        })),
      ]);
    } catch {
      setExtractError('Bill upload unavailable right now. Please enter line items manually below.');
    } finally {
      setExtracting(false);
    }
  };

  const selectedRefAmount = getReferenceCap(procedure, category, roomTypeMultiplier);
  const selectedCatMeta = CATEGORY_OPTIONS.find((c) => c.value === category)!;

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const billedAmount = parseFloat(amountInput);
    if (!billedAmount || isNaN(billedAmount) || billedAmount <= 0) return;

    setItems((prev) => [
      ...prev,
      {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        description: description.trim() || selectedCatMeta.label,
        billedAmount,
      },
    ]);
    setDescription('');
    setAmountInput('');
  };

  const handleLoadSampleBill = () => {
    const sample: AuditLineItem[] = [
      {
        id: `sample-1-${Date.now()}`,
        category: 'surgeonAndAnesthesia',
        description: 'Lead Surgeon & Anesthesia Team',
        billedAmount: Math.round(procedure.breakdown.surgeonAndAnesthesia * 1.12),
      },
      {
        id: `sample-2-${Date.now()}`,
        category: 'operatingTheater',
        description: 'OT Charges & Equipment Rental',
        billedAmount: Math.round(procedure.breakdown.operatingTheater * 1.28),
      },
      {
        id: `sample-3-${Date.now()}`,
        category: 'consumablesAndPPE',
        description: 'Surgical PPE, Gloves & Disposables',
        billedAmount: Math.round(procedure.breakdown.consumablesAndPPE * 1.85),
      },
      ...(procedure.breakdown.implantsAndProsthetics > 0
        ? [
            {
              id: `sample-4-${Date.now()}`,
              category: 'implantsAndProsthetics' as BillCategoryKey,
              description: 'Stent / Prosthetic Implant Charge',
              billedAmount: Math.round(procedure.breakdown.implantsAndProsthetics * 1.32),
            },
          ]
        : []),
      {
        id: `sample-5-${Date.now()}`,
        category: 'other',
        description: 'Separate Pulse Oximeter & Linen Fee',
        billedAmount: 4800,
      },
    ];
    setItems(sample);
  };

  const auditedRows = useMemo(() => {
    return items.map((item) => {
      const meta = CATEGORY_OPTIONS.find((c) => c.value === item.category)!;
      const refCap = getReferenceCap(procedure, item.category, roomTypeMultiplier);
      const diff = item.billedAmount - refCap;
      const pct = refCap > 0 ? Math.round((diff / refCap) * 100) : 100;

      let status: 'fair' | 'warning' | 'overcharge' = 'fair';
      if (item.category === 'other' && item.billedAmount > 0) {
        status = 'overcharge';
      } else if (refCap === 0 && item.billedAmount > 0) {
        status = 'overcharge';
      } else if (pct > meta.maxTolerancePct + 15) {
        status = 'overcharge';
      } else if (pct > meta.maxTolerancePct) {
        status = 'warning';
      }

      const overchargeAmount = status === 'fair' ? 0 : Math.max(0, diff);

      return {
        ...item,
        meta,
        refCap,
        diff,
        pct,
        status,
        overchargeAmount,
      };
    });
  }, [items, procedure, roomTypeMultiplier]);

  const summary = useMemo(() => {
    const totalBilled = auditedRows.reduce((acc, r) => acc + r.billedAmount, 0);
    const totalRef = auditedRows.reduce((acc, r) => acc + r.refCap, 0);
    const totalOvercharge = auditedRows.reduce((acc, r) => acc + r.overchargeAmount, 0);
    const flaggedCount = auditedRows.filter((r) => r.status !== 'fair').length;
    const fairCount = auditedRows.length - flaggedCount;
    const compliancePct =
      auditedRows.length > 0 ? Math.round((fairCount / auditedRows.length) * 100) : 100;

    return { totalBilled, totalRef, totalOvercharge, flaggedCount, fairCount, compliancePct };
  }, [auditedRows]);

  const disputeText = useMemo(() => {
    const flagged = auditedRows.filter((r) => r.status !== 'fair');
    const lines = flagged.map(
      (r, idx) =>
        `${idx + 1}. ${r.description} (${r.meta.label})\n   - Billed: ₹${r.billedAmount.toLocaleString('en-IN')}\n   - Reference Cap: ₹${r.refCap.toLocaleString('en-IN')}\n   - Excess Claimed: ₹${r.overchargeAmount.toLocaleString('en-IN')} [${r.meta.rule}]`
    );

    return `SUBJECT: Formal Request for Itemized Bill Audit & Overcharge Review\nDate: ${new Date().toLocaleDateString('en-IN')}\nProcedure: ${procedure.name}\nRoom Tier: ${roomTypeName}\n\nTo the Hospital Billing Grievance / Nodal Officer,\n\nI request a formal review of the following billed line items that exceed standardized reference benchmarks and statutory ceilings:\n\n${lines.join('\n\n')}\n\nTotal Flagged Excess Amount: ₹${summary.totalOvercharge.toLocaleString('en-IN')}\nTotal Billed (Audited Lines): ₹${summary.totalBilled.toLocaleString('en-IN')}\nTotal Reference Benchmark: ₹${summary.totalRef.toLocaleString('en-IN')}\n\nPlease provide the NPPA-mandated manufacturer invoices and an itemized justification within 48 hours, failing which I reserve the right to escalate to the National Consumer Helpline (1915) / IRDAI Bima Bharosa.\n\nGenerated via Sushriq Fair Billing Auditor`;
  }, [auditedRows, procedure.name, roomTypeName, summary]);

  const handleCopyDispute = () => {
    navigator.clipboard?.writeText(disputeText).catch(() => {});
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  return (
    <Card className="border-[#E5E7EB]">
      <CardHeader className="space-y-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-[18px] text-[#0F172A]">
              Bill Auditor with Reference Pricing
            </CardTitle>
            <p className="text-[13px] text-[#334155] mt-1">
              Add one or more line items from your hospital bill to compare against{' '}
              <strong className="text-[#0F172A]">{procedure.name}</strong> reference caps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={handleBillFileUpload}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={extracting}
              onClick={() => fileInputRef.current?.click()}
              className="text-[12px] inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              {extracting ? 'Reading bill...' : 'Upload bill'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadSampleBill}
              className="text-[12px] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF5C00]" />
              Load sample bill
            </Button>
            {items.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setItems([])}
                className="text-[12px]"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Extraction fallback notice */}
        {extractError && (
          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[12px]">
            {extractError}
          </div>
        )}

        {/* Add Line-Item Form */}
        <form onSubmit={handleAddItem} className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Bill category
              </label>
              <GlideSelect
                value={category}
                onChange={(val) => setCategory(val as BillCategoryKey)}
                options={CATEGORY_OPTIONS.map((c) => ({ value: c.value, label: c.label }))}
                ariaLabel="Bill category"
                size="lg"
                menuWidth={260}
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Line item description
              </label>
              <input
                type="text"
                placeholder="e.g. Surgical PPE pack"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-10 px-3 text-[13px] rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] focus:outline-none focus:border-[#FF5C00]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Billed (₹)
              </label>
              <input
                type="number"
                min={1}
                placeholder="Amount"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full h-10 px-3 text-[13px] rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] focus:outline-none focus:border-[#FF5C00]"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" size="md" className="w-full h-10">
                <Plus className="w-4 h-4 mr-1" />
                Add
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#334155] pt-1">
            <span>
              Reference cap for <strong>{selectedCatMeta.label}</strong>:{' '}
              <strong className="font-mono text-[#0F172A]">
                {category === 'other'
                  ? '₹0 (Should be bundled)'
                  : `₹${selectedRefAmount.toLocaleString('en-IN')}`}
              </strong>
            </span>
            <span className="text-[#64748B]">{selectedCatMeta.rule}</span>
          </div>
        </form>

        {/* Summary KPI Strip */}
        {auditedRows.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-[#E5E7EB] bg-white">
              <span className="text-[12px] text-[#64748B] block">Total billed</span>
              <span className="text-[18px] font-bold font-mono text-[#0F172A]">
                ₹{summary.totalBilled.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-[#E5E7EB] bg-white">
              <span className="text-[12px] text-[#64748B] block">Reference benchmark</span>
              <span className="text-[18px] font-bold font-mono text-[#0F172A]">
                ₹{summary.totalRef.toLocaleString('en-IN')}
              </span>
            </div>
            <div
              className={`p-3.5 rounded-xl border ${
                summary.totalOvercharge > 0
                  ? 'border-red-200 bg-red-50'
                  : 'border-emerald-200 bg-emerald-50'
              }`}
            >
              <span
                className={`text-[12px] block ${
                  summary.totalOvercharge > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                Flagged overcharge
              </span>
              <span
                className={`text-[18px] font-bold font-mono ${
                  summary.totalOvercharge > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                ₹{summary.totalOvercharge.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-[#E5E7EB] bg-white">
              <span className="text-[12px] text-[#64748B] block">Fair billing score</span>
              <span className="text-[18px] font-bold font-mono text-[#0F172A]">
                {summary.compliancePct}%
              </span>
              <span className="text-[12px] text-[#64748B] ml-1.5">
                ({summary.fairCount}/{auditedRows.length} fair)
              </span>
            </div>
          </div>
        )}

        {/* Itemized Audit Ledger */}
        {auditedRows.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-xl border border-dashed border-[#CBD5E1] text-[13px] text-[#64748B]">
            No bill line items added yet. Enter a charge above or click <strong>Load sample bill</strong> to test a full multi-line audit.
          </div>
        ) : (
          <div className="border border-[#E5E7EB] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px] min-w-[600px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[12px] text-[#334155]">
                  <th className="py-2.5 px-3 font-semibold">Line Item &amp; Rule</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Billed</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Reference</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Variance</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                  <th className="py-2.5 px-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {auditedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#0F172A]">{row.description}</div>
                      <div className="text-[12px] text-[#64748B]">{row.meta.rule}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                      ₹{row.billedAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#334155] whitespace-nowrap">
                      ₹{row.refCap.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-medium whitespace-nowrap ${
                        row.diff > 0 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {row.diff > 0 ? '+' : ''}₹{row.diff.toLocaleString('en-IN')}
                      {row.refCap > 0 && (
                        <span className="text-[12px] block">
                          ({row.pct > 0 ? '+' : ''}
                          {row.pct}%)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {row.status === 'overcharge' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-red-50 text-red-700 border border-red-200">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Overcharge
                        </span>
                      ) : row.status === 'warning' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Review
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Fair
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right">
                      <button
                        type="button"
                        aria-label={`Remove ${row.description}`}
                        onClick={() => setItems((prev) => prev.filter((i) => i.id !== row.id))}
                        className="p-1.5 text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Generate Dispute Notice CTA when overcharges exist */}
        {summary.flaggedCount > 0 && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-[13px] text-red-900">
              <FileWarning className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong>
                  {summary.flaggedCount} item{summary.flaggedCount > 1 ? 's' : ''} flagged above reference caps
                </strong>{' '}
                — total potential excess of{' '}
                <strong className="font-mono">₹{summary.totalOvercharge.toLocaleString('en-IN')}</strong>.
              </div>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowDisputeModal(true)}
              className="shrink-0"
            >
              Generate dispute notice
            </Button>
          </div>
        )}
      </CardContent>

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
    </Card>
  );
};
