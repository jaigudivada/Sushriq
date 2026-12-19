import React, { useEffect, useState } from 'react';
import { Card } from '../ui/Card';
import type { ReferenceStatusResponse } from '../../lib/referenceTypes';
import { Info } from 'lucide-react';

interface MethodologyPanelProps {
  feature: 'bills' | 'substitution';
}

export const MethodologyPanel: React.FC<MethodologyPanelProps> = ({ feature }) => {
  const [status, setStatus] = useState<ReferenceStatusResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/reference/status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then((d: ReferenceStatusResponse) => {
        if (active) setStatus(d);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const evalData = feature === 'bills' ? status?.evaluations.bills : status?.evaluations.substitution;
  const relevantDatasets =
    feature === 'bills'
      ? ['nppa_ceiling_prices', 'cghs_pmjay_rates']
      : ['brand_salt_map', 'jan_aushadhi_products', 'interactions'];

  return (
    <Card className="p-4 space-y-2.5 text-left border-[#E8ECF3] bg-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#0F172A] flex items-center gap-1.5">
          <Info className="w-4 h-4 text-[#475569]" />
          Methodology and accuracy
        </span>
        {evalData?.status === 'MEASURED' ? (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
              evalData.passed
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {evalData.accuracyPct}% ({evalData.correctItems}/{evalData.totalItems}) &middot;{' '}
            {evalData.passed ? 'PASS' : 'FAIL'} (target &ge; {evalData.targetPct}%)
          </span>
        ) : (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-[#475569] border border-[#CBD5E1]">
            Not measured yet
          </span>
        )}
      </div>

      <p className="text-[12px] text-[#334155] leading-relaxed">
        {feature === 'bills'
          ? 'Extraction reads structured PDF text first and falls back to vision extraction only for scanned/image bills. All matching, reconciliation, and overcharge calculations run deterministically in code against imported NPPA and CGHS/PM-JAY reference files.'
          : 'Prescribed brands are mapped to salt compositions deterministically. Generics are suggested only when salt composition, strength, and dosage form all match exactly. Interaction checks cover all salt pairs in both directions.'}
      </p>

      {evalData?.status === 'MEASURED' && evalData.measuredAt && (
        <p className="text-[11px] text-[#64748B]">
          Last evaluated: {evalData.measuredAt.slice(0, 10)}
        </p>
      )}

      {!failed && status && (
        <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
          {status.sources
            .filter((s) => relevantDatasets.includes(s.dataset))
            .map((s) => (
              <span
                key={s.dataset}
                className={`px-2 py-0.5 rounded border ${
                  s.status === 'loaded'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {s.dataset}: {s.rowCount} rows
                {s.status === 'missing'
                  ? ' (missing)'
                  : s.status === 'below_minimum'
                  ? ` (min ${s.minimumRequired})`
                  : ''}
              </span>
            ))}
        </div>
      )}

      {failed && (
        <p className="text-[11px] text-[#64748B]">
          Reference database status unavailable in static preview. Start the local server to inspect imported reference counts.
        </p>
      )}
    </Card>
  );
};
