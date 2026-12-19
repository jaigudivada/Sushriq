import React, { useRef, useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { MethodologyPanel } from './MethodologyPanel';
import type { PrescriptionAnalysisResult, PrescribedMedicineInput } from '../../lib/substitutionEngine';
import { AlertTriangle, CheckCircle2, Loader2, Plus, ShieldAlert, Trash2, Upload } from 'lucide-react';

export const PrescriptionSubstitutionSection: React.FC = () => {
  const [rows, setRows] = useState<PrescribedMedicineInput[]>([
    { name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 },
  ]);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PrescriptionAnalysisResult | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const updateRow = (idx: number, field: keyof PrescribedMedicineInput, value: string | number) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, { name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 }]);
  };

  const removeRow = (idx: number) => {
    setRows((prev) => (prev.length === 1 ? [{ name: '', strength: '', form: '', dosage: '', duration: '', quantityPacks: 1 }] : prev.filter((_, i) => i !== idx)));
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

      setRows(
        data.medicines.map((m: any) => ({
          name: m.name || '',
          strength: m.strength || '',
          form: m.form || '',
          dosage: m.dosage || '',
          duration: m.duration || '',
          quantityPacks: 1,
        }))
      );
      setResult(null);
    } catch {
      setError('Prescription reader is unavailable right now. Please type the medicines manually below.');
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    const clean = rows.filter((r) => r.name.trim().length > 0);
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
        body: JSON.stringify({ medicines: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Unable to check prescription against reference database.');
        return;
      }
      setResult(data as PrescriptionAnalysisResult);
    } catch {
      setError('Reference database service is unavailable. Make sure the backend server is running.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4 text-left">
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Prescription generic substitution &amp; interaction check
            </h2>
            <p className="text-[12px] text-[#475569]">
              Type prescribed brands or upload a sample prescription photo/PDF to review exact generic equivalents and salt-pair interactions.
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={handleUploadPrescription}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Upload className="w-4 h-4 mr-1.5" />}
              {uploading ? 'Reading...' : 'Upload prescription'}
            </Button>
          </div>
        </div>

        <p className="text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-1.5 rounded-md">
          Privacy notice: Uploaded prescriptions are not saved unless you choose to save them. Under free-tier API terms, uploaded data may be processed by Google — use sample or synthetic documents only for demos.
        </p>

        {error && (
          <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[12px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Editable Prescription Table */}
        <div className="space-y-2">
          {rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-4">
                <Input
                  type="text"
                  placeholder="Brand name"
                  value={row.name}
                  onChange={(e) => updateRow(idx, 'name', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="Strength"
                  value={row.strength || ''}
                  onChange={(e) => updateRow(idx, 'strength', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="Form"
                  value={row.form || ''}
                  onChange={(e) => updateRow(idx, 'form', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="text"
                  placeholder="Dosage"
                  value={row.dosage || ''}
                  onChange={(e) => updateRow(idx, 'dosage', e.target.value)}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-1">
                <Input
                  type="number"
                  min={1}
                  placeholder="Packs"
                  value={row.quantityPacks ?? 1}
                  onChange={(e) => updateRow(idx, 'quantityPacks', Math.max(1, Number(e.target.value) || 1))}
                  className="text-[13px]"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  aria-label="Remove medicine"
                  className="p-2 text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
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
          <Button type="button" variant="primary" size="sm" disabled={analyzing} onClick={handleAnalyze}>
            {analyzing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
            {analyzing ? 'Checking...' : 'Check generics & interactions'}
          </Button>
        </div>

        {/* Deterministic Output */}
        {result && (
          <div className="space-y-4 pt-3 border-t border-[#E8ECF3]">
            {/* Substitution Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[#0F172A]">
                  Generic equivalents (exact salt + strength + dosage form)
                </h3>
                {result.totals.equivalentFoundCount > 0 && (
                  <span className="text-[12px] font-semibold text-emerald-700">
                    Total savings: ₹{result.totals.totalSavingsInr.toFixed(2)} ({result.totals.totalSavingsPercent}%)
                  </span>
                )}
              </div>

              <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-lg overflow-hidden">
                {result.items.map((item, idx) => (
                  <div key={idx} className="p-3 text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-medium text-[#0F172A]">{item.prescribedName}</div>
                      {item.brandStatus === 'not_in_database' && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          Not in database
                        </span>
                      )}
                      {item.brandStatus === 'matched' && item.brand && (
                        <div className="text-[11px] text-[#475569]">
                          {item.brand.salt_composition} &middot; {item.brand.strength} &middot; {item.brand.dosage_form} &middot; Source: {item.brand.source_name} ({item.brand.effective_date})
                        </div>
                      )}
                      {item.substitutionStatus === 'no_equivalent_found' && (
                        <span className="inline-block mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          No equivalent found
                        </span>
                      )}
                      {item.substitutionStatus === 'equivalent_found' && item.generic && (
                        <div className="text-[12px] text-emerald-800 font-medium flex items-center gap-1 pt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {item.generic.product_name} ({item.generic.product_code}) &middot; ₹{item.generic.price_mrp.toFixed(2)} / {item.generic.pack_size}
                          </span>
                        </div>
                      )}
                    </div>
                    {item.substitutionStatus === 'equivalent_found' && item.savingsPerUnitInr !== null && (
                      <div className="sm:text-right font-mono shrink-0">
                        <div className="text-emerald-700 font-semibold">
                          Save ₹{(item.savingsPerPackInr ?? 0).toFixed(2)} ({item.savingsPercent ?? 0}%)
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          ₹{item.savingsPerUnitInr.toFixed(2)}/unit
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Interactions */}
            <div className="space-y-2">
              <h3 className="text-[14px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#334155]" />
                Drug salt interaction check
              </h3>
              {result.interactions.length === 0 ? (
                <p className="text-[12px] text-[#64748B]">
                  Add at least two recognized salts to check pair interactions.
                </p>
              ) : (
                <div className="space-y-2">
                  {result.interactions.map((ix, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg border text-[12px] space-y-1 ${
                        ix.status === 'interaction_found'
                          ? ix.severity === 'major'
                            ? 'bg-red-50 border-red-200 text-red-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                          : 'bg-[#F8FAFC] border-[#E8ECF3] text-[#334155]'
                      }`}
                    >
                      <div className="font-semibold">
                        {ix.drugA} + {ix.drugB}
                        {ix.status === 'interaction_found' && ix.severity && (
                          <span className="ml-2 uppercase text-[10px] px-1.5 py-0.5 rounded bg-white/80 border">
                            {ix.severity}
                          </span>
                        )}
                      </div>
                      {ix.status === 'interaction_found' ? (
                        <>
                          <div>{ix.effect}</div>
                          <div><strong>Recommendation:</strong> {ix.recommendation}</div>
                          <div className="text-[11px] opacity-80">Source: {ix.source}</div>
                        </>
                      ) : (
                        <div>No known interaction in our database</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#64748B]">
                Informational only. Always confirm generic substitution and potential drug interactions with a doctor or pharmacist.
              </p>
            </div>
          </div>
        )}
      </Card>

      <MethodologyPanel feature="substitution" />
    </div>
  );
};
