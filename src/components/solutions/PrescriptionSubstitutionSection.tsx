import React, { useEffect, useRef, useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { MethodologyPanel } from './MethodologyPanel';
import type { PrescribedMedicineInput } from '../../lib/substitutionEngine';
import type { ExtendedSubstitutionResult } from '../../lib/webSubstitutionEngine';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';

interface BrandSuggestion {
  brand_name: string;
  salt_composition: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  mrp: number;
}

const SAMPLE_PRESCRIPTION: PrescribedMedicineInput[] = [
  { name: 'Augmentin 625 Duo Tablet', strength: '500mg + 125mg', form: 'Tablet', dosage: '1-0-1', duration: '5 days', quantityPacks: 1 },
  { name: 'Azithral 500 Tablet', strength: '500mg', form: 'Tablet', dosage: '1-0-0', duration: '5 days', quantityPacks: 1 },
  { name: 'Aciloc RD 20 Tablet', strength: '10mg + 20mg', form: 'Tablet', dosage: '1-0-0', duration: '7 days', quantityPacks: 1 },
  { name: 'Atorfit CV 10 Capsule', strength: '10mg + 75mg', form: 'Capsule', dosage: '0-0-1', duration: '30 days', quantityPacks: 1 },
];

export const PrescriptionSubstitutionSection: React.FC = () => {
  const [rows, setRows] = useState<PrescribedMedicineInput[]>([
    { name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 },
  ]);
  const [suggestions, setSuggestions] = useState<BrandSuggestion[]>([]);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtendedSubstitutionResult | null>(null);
  const [interactionFilter, setInteractionFilter] = useState<'all' | 'warnings'>('all');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (suggestTimer.current) clearTimeout(suggestTimer.current);
    };
  }, []);

  const fetchSuggestions = (query: string) => {
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    suggestTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/reference/substitute?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.brands)) {
          setSuggestions(data.brands);
        }
      } catch {
        // Silent autocomplete fallback
      }
    }, 180);
  };

  const updateRow = (idx: number, field: keyof PrescribedMedicineInput, value: string | number) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
    if (field === 'name' && typeof value === 'string') {
      fetchSuggestions(value);
      const exact = suggestions.find(
        (s) => s.brand_name.toLowerCase() === value.trim().toLowerCase()
      );
      if (exact) {
        setRows((prev) =>
          prev.map((r, i) =>
            i === idx
              ? {
                  ...r,
                  name: exact.brand_name,
                  strength: r.strength || exact.strength,
                  form: r.form || exact.dosage_form,
                }
              : r
          )
        );
      }
    }
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 },
    ]);
  };

  const removeRow = (idx: number) => {
    setRows((prev) =>
      prev.length === 1
        ? [{ name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 }]
        : prev.filter((_, i) => i !== idx)
    );
  };

  const runAnalysis = async (medicines: PrescribedMedicineInput[]) => {
    const clean = medicines.filter((r) => r.name.trim().length > 0);
    if (clean.length === 0) {
      setError('Enter at least one prescribed medicine name before checking.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/reference/substitute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medicines: clean, mode: 'web_ai' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Unable to check prescription right now.');
        return;
      }
      setResult(data as ExtendedSubstitutionResult);
      setInteractionFilter('all');
    } catch {
      setError('Generic substitution service is temporarily unavailable. Please try again in a moment.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUploadPrescription = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setError('Unsupported file format. Please upload a PDF, JPG, or PNG prescription.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('File exceeds the 6 MB maximum size limit.');
      return;
    }

    setUploading(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const s = String(reader.result || '');
          const idx = s.indexOf(',');
          resolve(idx >= 0 ? s.slice(idx + 1) : s);
        };
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/ai/extract-prescription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, base64Data }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.medicines)) {
        setError(data?.error || 'Could not extract medicines. Please enter your prescription manually below.');
        return;
      }

      const extracted: PrescribedMedicineInput[] = data.medicines.map((m: any) => ({
        name: m.name || '',
        strength: m.strength || '',
        form: m.form || '',
        dosage: m.dosage || '',
        duration: m.duration || '',
        quantityPacks: 1,
      }));
      setRows(extracted);
      setResult(null);
      await runAnalysis(extracted);
    } catch {
      setError('Prescription reader is unavailable right now. Please type the medicines manually below.');
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSample = async () => {
    setRows(SAMPLE_PRESCRIPTION);
    await runAnalysis(SAMPLE_PRESCRIPTION);
  };

  const visibleInteractions = result
    ? result.interactions.filter(
        (ix) => interactionFilter === 'all' || ix.status === 'interaction_found'
      )
    : [];

  return (
    <div id="prescription-generic-checker" className="space-y-4 text-left scroll-mt-24">
      <Card className="p-5 sm:p-6 space-y-4">
        {/* Header + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">
              Generic Medicine Recommendation &amp; Interaction Check
            </h2>
            <p className="text-[13px] text-[#334155]">
              Enter any prescribed brand or upload a prescription to identify salt compositions, find equivalent generic alternatives, compare prices, and check drug interactions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={handleUploadPrescription}
              className="hidden"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={uploading || analyzing}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 mr-1.5" />
              )}
              {uploading ? 'Reading...' : 'Upload prescription'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading || analyzing}
              onClick={handleLoadSample}
            >
              <Sparkles className="w-4 h-4 mr-1.5" />
              Load sample prescription
            </Button>
          </div>
        </div>

        {/* Clinical Safety Banner */}
        <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/70 text-[12px] text-amber-950 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Medical safety warning:</strong> Substitutions are never recommended by brand name alone — every suggested PMBJP generic passes exact salt composition, strength, and dosage form validation. Always obtain approval from a qualified doctor or pharmacist before changing any medication.
          </span>
        </div>

        <p className="text-[12px] text-[#64748B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-2 rounded-md">
          Privacy notice: Uploaded prescriptions are not stored unless you choose to save them. Under free-tier terms, uploaded files may be processed externally — use sample or synthetic prescriptions only for demos.
        </p>

        {error && (
          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 text-[12px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Brand Autocomplete Datalist */}
        <datalist id="sushriq-brand-suggestions">
          {suggestions.map((s) => (
            <option key={`${s.brand_name}-${s.strength}`} value={s.brand_name}>
              {s.salt_composition} ({s.strength} {s.dosage_form})
            </option>
          ))}
        </datalist>

        {/* Editable Prescription Table */}
        <div className="space-y-2">
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[12px] font-medium text-[#64748B] px-0.5">
            <div className="sm:col-span-4">Brand name</div>
            <div className="sm:col-span-2">Strength (optional)</div>
            <div className="sm:col-span-2">Dosage form</div>
            <div className="sm:col-span-2">Frequency / Dosage</div>
            <div className="sm:col-span-1">Packs</div>
            <div className="sm:col-span-1" />
          </div>

          {rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-4">
                <Input
                  type="text"
                  list="sushriq-brand-suggestions"
                  placeholder="e.g. Dolo 650, Pan 40"
                  value={row.name}
                  onChange={(e) => updateRow(idx, 'name', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="e.g. 500mg"
                  value={row.strength || ''}
                  onChange={(e) => updateRow(idx, 'strength', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="e.g. Tablet"
                  value={row.form || ''}
                  onChange={(e) => updateRow(idx, 'form', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="e.g. 1-0-1"
                  value={row.dosage || ''}
                  onChange={(e) => updateRow(idx, 'dosage', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-1">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="Packs"
                  value={row.quantityPacks ?? 1}
                  onChange={(e) =>
                    updateRow(idx, 'quantityPacks', Math.max(1, Number(e.target.value) || 1))
                  }
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  aria-label="Remove medicine"
                  className="p-2 text-[#64748B] hover:text-red-700 bg-transparent border-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="w-4 h-4 mr-1" /> Add medicine
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={analyzing || uploading}
            onClick={() => runAnalysis(rows)}
          >
            {analyzing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
            {analyzing ? 'Checking medicines...' : 'Check generics & interactions'}
          </Button>
        </div>

        {/* Deterministic Analysis Results */}
        {result && (
          <div className="space-y-5 pt-4 border-t border-[#E8ECF3]">
            {result.webWarning && (
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 text-[12px]">
                {result.webWarning}
              </div>
            )}

            {result.checkedAt && (
              <div className="text-[12px] text-[#64748B] text-right">
                Checked {result.checkedAt.slice(0, 10)}
              </div>
            )}

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-[12px]">
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                <span className="text-[#64748B] block">Brands identified</span>
                <span className="font-mono text-[16px] font-bold text-[#0F172A]">
                  {result.totals.matchedBrandCount} / {result.items.length}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                <span className="text-[#64748B] block">
                  {result.mode === 'web_ai' ? 'Generic matches' : 'PMBJP matches'}
                </span>
                <span className="font-mono text-[16px] font-bold text-[#0F172A]">
                  {result.totals.equivalentFoundCount}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                <span className="text-[#64748B] block">Branded total</span>
                <span className="font-mono text-[16px] font-bold text-[#0F172A]">
                  ₹{result.totals.brandTotalInr.toFixed(2)}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 block">Total savings</span>
                <span className="font-mono text-[16px] font-bold text-emerald-700">
                  ₹{result.totals.totalSavingsInr.toFixed(2)} ({result.totals.totalSavingsPercent}%)
                </span>
              </div>
              <div
                className={`p-3 rounded-lg border col-span-2 sm:col-span-1 ${
                  result.totals.interactionWarningCount > 0
                    ? 'bg-red-50 border-red-200'
                    : 'bg-[#F8FAFC] border-[#E8ECF3]'
                }`}
              >
                <span
                  className={`block ${
                    result.totals.interactionWarningCount > 0
                      ? 'text-red-700'
                      : 'text-[#64748B]'
                  }`}
                >
                  Interaction alerts
                </span>
                <span
                  className={`font-mono text-[16px] font-bold ${
                    result.totals.interactionWarningCount > 0
                      ? 'text-red-700'
                      : 'text-[#0F172A]'
                  }`}
                >
                  {result.totals.interactionWarningCount}
                </span>
              </div>
            </div>

            {/* Brand -> Salt -> Generic Equivalent & Price Comparison */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-[#0F172A]">
                  Brand identification, generic equivalents &amp; price comparison
                </h3>
                {result.totals.equivalentFoundCount > 0 && (
                  <span className="text-[12px] font-medium text-[#334155]">
                    Generic equivalent total:{' '}
                    <strong className="font-mono text-emerald-700">
                      ₹{result.totals.genericTotalInr.toFixed(2)}
                    </strong>
                  </span>
                )}
              </div>

              <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-lg overflow-hidden">
                {result.items.map((item, idx) => (
                  <div
                    key={`${item.prescribedName}-${idx}`}
                    className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start text-[13px]"
                  >
                    <div className="lg:col-span-7 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#0F172A] text-[14px]">
                          {item.prescribedName}
                        </span>
                        {item.dosage && (
                          <span className="text-[12px] text-[#64748B]">({item.dosage})</span>
                        )}
                      </div>

                      {item.brandStatus === 'not_in_database' && (
                        <div className="space-y-1">
                          <span className="inline-block text-[12px] font-medium px-2 py-0.5 rounded bg-slate-100 text-[#334155]">
                            Not in database
                          </span>
                          {item.validationMessage && (
                            <p className="text-[12px] text-[#64748B]">{item.validationMessage}</p>
                          )}
                        </div>
                      )}

                      {item.brandStatus === 'matched' && item.brand && (
                        <div className="text-[12px] text-[#334155] space-y-0.5">
                          <div>
                            <strong>Salt composition:</strong> {item.brand.salt_composition} &middot;{' '}
                            <strong>Strength:</strong> {item.brand.strength} &middot;{' '}
                            <strong>Form:</strong> {item.brand.dosage_form}
                          </div>
                          <div className="text-[#64748B] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              Branded MRP: ₹{item.brand.mrp.toFixed(2)} / {item.brand.pack_size} &middot;{' '}
                              {item.brand.source_name} ({item.brand.effective_date})
                            </span>
                            {item.brand.source_url?.startsWith('https://') && (
                              <a
                                href={item.brand.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1D4ED8] hover:underline font-medium"
                              >
                                Verify on source
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {item.substitutionStatus === 'no_equivalent_found' && (
                        <div className="space-y-1 pt-0.5">
                          <span
                            className={`inline-block text-[12px] font-medium px-2 py-0.5 rounded border ${
                              item.validationStatus === 'input_mismatch'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {item.validationStatus === 'input_mismatch'
                              ? 'Strength / form mismatch — blocked'
                              : 'No equivalent found'}
                          </span>
                          {item.validationMessage && (
                            <p className="text-[12px] text-[#64748B]">{item.validationMessage}</p>
                          )}
                        </div>
                      )}

                      {item.substitutionStatus === 'equivalent_found' && item.generic && (
                        <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
                          <div className="text-[13px] text-emerald-800 font-semibold flex items-start gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                              {item.generic.product_code.startsWith('PMBJP-') ||
                              item.generic.source_url?.includes('janaushadhi.gov.in')
                                ? 'PMBJP Generic: '
                                : 'Generic Alternative: '}
                              {item.generic.product_name} ({item.generic.product_code})
                            </span>
                          </div>
                          <div className="text-[12px] text-[#334155]">
                            Exact match verified: {item.generic.salt_composition} &middot;{' '}
                            {item.generic.strength} &middot; {item.generic.dosage_form}
                          </div>
                          <div className="text-[12px] text-[#64748B] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              Pack: ₹{item.generic.price_mrp.toFixed(2)} / {item.generic.pack_size} &middot;{' '}
                              {item.generic.source_name}
                            </span>
                            {item.generic.source_url?.startsWith('https://') && (
                              <a
                                href={item.generic.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1D4ED8] hover:underline font-medium"
                              >
                                Verify on source
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Side-by-side Price Comparison & Savings */}
                    <div className="lg:col-span-5 lg:text-right font-mono space-y-1 shrink-0">
                      {item.brand && (
                        <div className="text-[12px] text-[#64748B]">
                          Branded pack: <span className="text-[#0F172A] font-semibold">₹{item.brand.mrp.toFixed(2)}</span>
                        </div>
                      )}
                      {item.substitutionStatus === 'equivalent_found' &&
                        item.equivalentGenericPackCostInr !== null &&
                        item.equivalentGenericPackCostInr !== undefined && (
                          <div className="text-[12px] text-[#64748B]">
                            Equivalent generic:{' '}
                            <span className="text-emerald-700 font-semibold">
                              ₹{item.equivalentGenericPackCostInr.toFixed(2)}
                            </span>
                          </div>
                        )}
                      {item.substitutionStatus === 'equivalent_found' &&
                        item.savingsPerUnitInr !== null && (
                          <div className="pt-0.5">
                            <div className="text-[15px] text-emerald-700 font-bold">
                              Save ₹{(item.savingsPerPackInr ?? 0).toFixed(2)} ({item.savingsPercent ?? 0}%)
                            </div>
                            <div className="text-[12px] text-[#64748B]">
                              ₹{item.savingsPerUnitInr.toFixed(2)} saved / unit
                            </div>
                          </div>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Drug Interaction Warnings */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#334155]" />
                  Drug interaction warnings ({result.totals.interactionWarningCount} found)
                </h3>
                {result.interactions.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={interactionFilter === 'all'}
                      onClick={() => setInteractionFilter('all')}
                      className={`px-2.5 py-1 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                        interactionFilter === 'all'
                          ? 'bg-[#FF5C00] border-[#FF5C00] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      All pairs ({result.interactions.length})
                    </button>
                    <button
                      type="button"
                      aria-pressed={interactionFilter === 'warnings'}
                      onClick={() => setInteractionFilter('warnings')}
                      className={`px-2.5 py-1 rounded-full text-[12px] font-medium border cursor-pointer transition-colors ${
                        interactionFilter === 'warnings'
                          ? 'bg-[#FF5C00] border-[#FF5C00] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      Warnings only ({result.totals.interactionWarningCount})
                    </button>
                  </div>
                )}
              </div>

              {result.interactions.length === 0 ? (
                <p className="text-[12px] text-[#64748B]">
                  Add at least two recognized medicines to check salt-pair interactions.
                </p>
              ) : visibleInteractions.length === 0 ? (
                <p className="text-[12px] text-[#64748B]">
                  No documented interactions among the checked pairs in our database. Confirm with your doctor or pharmacist.
                </p>
              ) : (
                <div className="space-y-2">
                  {visibleInteractions.map((ix, idx) => (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-lg border text-[12px] space-y-1 ${
                        ix.status === 'interaction_found'
                          ? ix.severity === 'major'
                            ? 'bg-red-50 border-red-200 text-red-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                          : 'bg-[#F8FAFC] border-[#E8ECF3] text-[#334155]'
                      }`}
                    >
                      <div className="font-semibold flex flex-wrap items-center gap-2">
                        <span>
                          {ix.drugA} + {ix.drugB}
                        </span>
                        {ix.status === 'interaction_found' && ix.severity && (
                          <span className="uppercase text-[11px] px-2 py-0.5 rounded bg-white border border-current/20">
                            {ix.severity}
                          </span>
                        )}
                      </div>
                      {ix.status === 'interaction_found' ? (
                        <>
                          <div>{ix.effect}</div>
                          <div>
                            <strong>Recommendation:</strong> {ix.recommendation}
                          </div>
                          <div className="text-[12px] opacity-80 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>Source: {ix.source}</span>
                            {ix.sourceUrl?.startsWith('https://') && (
                              <a
                                href={ix.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1D4ED8] hover:underline font-medium"
                              >
                                Verify source
                              </a>
                            )}
                          </div>
                        </>
                      ) : (
                        <div>No known interaction in our database</div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[12px] text-[#64748B]">
                Informational only. Always confirm generic substitutions and drug interactions with a qualified doctor or pharmacist before making any changes.
              </p>
            </div>
          </div>
        )}
      </Card>

      <MethodologyPanel feature="substitution" />
    </div>
  );
};
