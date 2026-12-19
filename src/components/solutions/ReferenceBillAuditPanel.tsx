import React, { useRef, useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Dialog } from '../ui/Dialog';
import { MethodologyPanel } from './MethodologyPanel';
import type {
  BillAuditResult,
  ExtractedBillItem,
  ReconciliationWarning,
} from '../../lib/billAuditEngine';
import { AlertTriangle, CheckCircle2, Loader2, Plus, Printer, Trash2, Upload } from 'lucide-react';

export const ReferenceBillAuditPanel: React.FC = () => {
  const [hospitalName, setHospitalName] = useState('');
  const [billDate, setBillDate] = useState('');
  const [statedTotal, setStatedTotal] = useState('');
  const [taxMeta, setTaxMeta] = useState<{
    gstin?: string;
    cgst?: number;
    sgst?: number;
    igst?: number;
    gstTotal?: number;
    discount?: number;
    roundOff?: number;
  } | null>(null);
  const [items, setItems] = useState<ExtractedBillItem[]>([
    { name: '', quantity: 1, unitPrice: 0, amount: 0 },
  ]);
  const [warnings, setWarnings] = useState<ReconciliationWarning[]>([]);
  const [extractionMethod, setExtractionMethod] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<BillAuditResult | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const updateItem = (idx: number, field: keyof ExtractedBillItem, value: string) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        if (field === 'name') return { ...it, name: value };
        const num = Number(value);
        return { ...it, [field]: Number.isFinite(num) ? num : 0 };
      })
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, { name: '', quantity: 1, unitPrice: 0, amount: 0 }]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) =>
      prev.length === 1 ? [{ name: '', quantity: 1, unitPrice: 0, amount: 0 }] : prev.filter((_, i) => i !== idx)
    );
  };

  const handleUploadBill = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setWarnings([]);
    setExtractionMethod(null);
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setError('Unsupported file format. Please upload a PDF, JPG, or PNG bill.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('File exceeds the 6 MB maximum size limit.');
      return;
    }

    setExtracting(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const s = String(reader.result || '');
          const comma = s.indexOf(',');
          resolve(comma >= 0 ? s.slice(comma + 1) : s);
        };
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/ai/extract-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, base64Data }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.items)) {
        setError(data?.error || 'Could not extract line items. Please enter them manually below.');
        if (Array.isArray(data?.warnings)) setWarnings(data.warnings);
        return;
      }

      setHospitalName(data.hospitalName || '');
      setBillDate(data.billDate || '');
      setStatedTotal(data.total ? String(data.total) : '');
      setTaxMeta(
        data.gstTotal || data.discount || data.roundOff || data.gstin
          ? {
              gstin: data.gstin || '',
              cgst: Number(data.cgst || 0),
              sgst: Number(data.sgst || 0),
              igst: Number(data.igst || 0),
              gstTotal: Number(data.gstTotal || 0),
              discount: Number(data.discount || 0),
              roundOff: Number(data.roundOff || 0),
            }
          : null
      );
      setItems(data.items);
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setExtractionMethod(data.extractionMethod || null);
      setAuditResult(null);
    } catch {
      setError('Bill extraction is unavailable right now. Please enter line items manually below.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRunAudit = async () => {
    const cleanItems = items.filter((it) => it.name.trim() && it.amount > 0);
    if (cleanItems.length === 0) {
      setError('Add at least one bill line item with a positive amount before auditing.');
      return;
    }

    setError(null);
    setAuditing(true);
    try {
      const res = await fetch('/api/reference/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hospitalName,
          billDate,
          items: cleanItems,
          cgst: taxMeta?.cgst ?? 0,
          sgst: taxMeta?.sgst ?? 0,
          igst: taxMeta?.igst ?? 0,
          gstTotal: taxMeta?.gstTotal ?? 0,
          discount: taxMeta?.discount ?? 0,
          roundOff: taxMeta?.roundOff ?? 0,
          total: statedTotal ? Number(statedTotal) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not audit bill against reference database.');
        if (Array.isArray(data?.warnings)) setWarnings(data.warnings);
        return;
      }
      setAuditResult(data as BillAuditResult);
      setWarnings(Array.isArray(data?.warnings) ? data.warnings : []);
    } catch {
      setError('Reference audit service is unavailable. Make sure the backend server is running.');
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="space-y-4 text-left">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #sushriq-printable-audit, #sushriq-printable-audit * { visibility: visible !important; }
          #sushriq-printable-audit { position: fixed !important; inset: 0 !important; background: #fff !important; padding: 24px !important; z-index: 99999 !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Itemized bill upload &amp; government benchmark audit
            </h2>
            <p className="text-[12px] text-[#475569]">
              Upload a sample bill (PDF/JPG/PNG) or enter items manually, review the extracted table, then audit against imported NPPA and CGHS/PM-JAY rates.
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={handleUploadBill}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={extracting}
              onClick={() => fileRef.current?.click()}
            >
              {extracting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Upload className="w-4 h-4 mr-1.5" />}
              {extracting ? 'Extracting...' : 'Upload bill PDF/photo'}
            </Button>
          </div>
        </div>

        <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-1.5 rounded-md">
          Privacy notice: Uploaded bills are not stored unless you choose to save them. Under free-tier API terms, uploaded data may be processed by Google — use sample or synthetic bills only for demos.
        </p>

        {error && (
          <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[12px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-950 text-[12px] space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Reconciliation warnings (please verify before auditing):
            </div>
            {warnings.map((w, idx) => (
              <div key={idx}>&bull; {w.message}</div>
            ))}
          </div>
        )}

        {/* Bill Header Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Input
            type="text"
            placeholder="Hospital name"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            className="text-[13px]"
          />
          <Input
            type="text"
            placeholder="Bill date (YYYY-MM-DD)"
            value={billDate}
            onChange={(e) => setBillDate(e.target.value)}
            className="text-[13px]"
          />
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Stated bill total (₹)"
            value={statedTotal}
            onChange={(e) => setStatedTotal(e.target.value)}
            className="text-[13px]"
          />
        </div>

        {taxMeta && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#334155] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-1.5 rounded-md font-mono">
            {taxMeta.gstin && <span>GSTIN: {taxMeta.gstin}</span>}
            {taxMeta.cgst ? <span>CGST: ₹{taxMeta.cgst.toFixed(2)}</span> : null}
            {taxMeta.sgst ? <span>SGST: ₹{taxMeta.sgst.toFixed(2)}</span> : null}
            {taxMeta.igst ? <span>IGST: ₹{taxMeta.igst.toFixed(2)}</span> : null}
            {taxMeta.gstTotal ? <span>Total GST: ₹{taxMeta.gstTotal.toFixed(2)}</span> : null}
            {taxMeta.discount ? <span>Discount: −₹{taxMeta.discount.toFixed(2)}</span> : null}
            {taxMeta.roundOff ? <span>Round-off: ₹{taxMeta.roundOff.toFixed(2)}</span> : null}
          </div>
        )}

        {/* Editable Extracted Items Review Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#334155]">
            <span>Review &amp; edit line items before auditing</span>
            {extractionMethod && (
              <span className="text-[11px] text-[#64748B]">
                Extracted via {extractionMethod === 'pdf_text' ? 'direct PDF text' : 'image reader'}
              </span>
            )}
          </div>
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-5">
                <Input
                  type="text"
                  placeholder="Medicine or procedure name"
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
                  onClick={() => removeItem(idx)}
                  aria-label="Remove item"
                  className="p-2 text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="w-4 h-4 mr-1" /> Add line item
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {auditResult && (
              <Button type="button" variant="outline" size="sm" onClick={() => setShowPrintModal(true)}>
                <Printer className="w-4 h-4 mr-1.5" /> Printable summary / PDF
              </Button>
            )}
            <Button type="button" variant="primary" size="sm" disabled={auditing} onClick={handleRunAudit}>
              {auditing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
              {auditing ? 'Auditing...' : 'Run reference audit'}
            </Button>
          </div>
        </div>

        {/* Audit Result Table */}
        {auditResult && (
          <div className="space-y-3 pt-3 border-t border-[#E8ECF3]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
              <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                <span className="text-[#64748B] block">Total billed</span>
                <span className="font-mono font-semibold text-[#0F172A]">₹{auditResult.totals.totalBilledInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                <span className="text-red-700 block">Total overcharge</span>
                <span className="font-mono font-semibold text-red-800">₹{auditResult.totals.totalOverchargeInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block">Within reference</span>
                <span className="font-mono font-semibold text-emerald-800">{auditResult.totals.okCount}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200">
                <span className="text-slate-700 block">No reference found</span>
                <span className="font-mono font-semibold text-slate-900">{auditResult.totals.unmatchedCount}</span>
              </div>
            </div>

            <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-lg overflow-hidden">
              {auditResult.items.map((it, idx) => (
                <div key={idx} className="p-3 text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-medium text-[#0F172A]">
                      {it.name} <span className="text-[11px] text-[#64748B]">(Qty {it.quantity} &times; ₹{it.billedUnitPrice.toFixed(2)})</span>
                    </div>
                    {it.status === 'no_reference' ? (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        No reference found
                      </span>
                    ) : (
                      <div className="text-[11px] text-[#475569]">
                        Ref: ₹{it.referenceUnitPrice?.toFixed(2)} &middot; {it.referenceSource} &middot; Version {it.referenceVersion}
                      </div>
                    )}
                    {(() => {
                      const oc = (it as any).onlineComparison as {
                        label: string;
                        unitPrice: number;
                        sourceName: string;
                        sourceUrl: string | null;
                        diffUnitInr: number;
                        diffPercent: number;
                      } | null | undefined;
                      if (!oc) return null;
                      const higher = oc.diffUnitInr > 0.01;
                      return (
                        <div className="text-[11px] text-[#334155] flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span>
                            Compare ({oc.label}): <strong className="font-mono">₹{oc.unitPrice.toFixed(2)}/unit</strong>
                            {higher ? (
                              <span className="text-amber-700 font-medium"> (+₹{oc.diffUnitInr.toFixed(2)} / +{oc.diffPercent}% above compare)</span>
                            ) : (
                              <span className="text-emerald-700 font-medium"> (within compare price)</span>
                            )}
                          </span>
                          {oc.sourceUrl && oc.sourceUrl.startsWith('https://') && (
                            <a
                              href={oc.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#2563EB] hover:underline font-medium"
                            >
                              Verify on source
                            </a>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="sm:text-right font-mono shrink-0">
                    {it.status === 'flagged' && (
                      <span className="text-red-700 font-semibold">
                        +₹{it.overchargeInr.toFixed(2)} (+{it.diffPercent}%)
                      </span>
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
              ))}
            </div>
          </div>
        )}
      </Card>

      <MethodologyPanel feature="bills" />

      {/* Printable Audit Summary Dialog */}
      <Dialog
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title="Printable Audit Summary"
        maxWidth="lg"
      >
        {auditResult && (
          <div id="sushriq-printable-audit" className="space-y-4 text-[13px] text-left">
            <div className="border-b border-[#E2E8F0] pb-3 flex flex-col sm:flex-row sm:justify-between gap-1">
              <div>
                <div className="font-bold text-[16px] text-[#0F172A]">Sushriq Bill Audit Summary</div>
                <div className="text-[#475569]">Hospital: {auditResult.hospitalName}</div>
                <div className="text-[#475569]">Bill date: {auditResult.billDate}</div>
              </div>
              <div className="sm:text-right text-[#475569]">
                <div>Audit date: {auditResult.auditedAt.slice(0, 10)}</div>
                <div>Unmatched items: {auditResult.totals.unmatchedCount}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-[#0F172A]">Flagged items above reference benchmark</div>
              {auditResult.items.filter((i) => i.status === 'flagged').length === 0 ? (
                <p className="text-[#475569]">No items exceeded the matched government reference ceiling.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
                  {auditResult.items
                    .filter((i) => i.status === 'flagged')
                    .map((i, idx) => (
                      <div key={idx} className="p-2.5 flex justify-between gap-2 text-[12px]">
                        <div>
                          <div className="font-medium text-[#0F172A]">{i.name}</div>
                          <div className="text-[#475569]">
                            Billed ₹{i.billedUnitPrice.toFixed(2)} vs Ref ₹{i.referenceUnitPrice?.toFixed(2)} &middot; {i.referenceSource}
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

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between items-center font-semibold">
              <span>Total identified overcharge</span>
              <span className="font-mono text-[16px] text-red-700">
                ₹{auditResult.totals.totalOverchargeInr.toLocaleString('en-IN')}
              </span>
            </div>

            <p className="text-[11px] text-[#64748B]">
              Disclaimer: Reference rates shown here are government benchmarks (NPPA / CGHS / PM-JAY) for informational review only and do not constitute a legal determination.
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
    </div>
  );
};
