import React from 'react';
import { Calendar, FileText, Pill } from 'lucide-react';

export interface MedicationEntry {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

export interface NormalizedRxDetails {
  rxNumber?: string;
  diagnosis?: string;
  medications: MedicationEntry[];
  medicationsSummary?: string;
  advice?: string;
  followUpDate?: string;
}

export function extractPrescriptionDetails(record: any): NormalizedRxDetails {
  const v = record?.vitals || {};
  const rx = record?.prescription || {};
  const medications: MedicationEntry[] = Array.isArray(rx.medications)
    ? rx.medications
    : Array.isArray(v.medications)
      ? v.medications
      : [];

  return {
    rxNumber: rx.rxNumber || v.rxNumber || undefined,
    diagnosis: rx.diagnosis || v.diagnosis || undefined,
    medications,
    medicationsSummary: v.medicationsSummary || undefined,
    advice: rx.advice || v.advice || undefined,
    followUpDate: rx.followUpDate || v.followUpDate || undefined,
  };
}

export function hasPrescriptionDetails(record: any): boolean {
  const d = extractPrescriptionDetails(record);
  return Boolean(
    d.medications.length > 0 ||
      d.medicationsSummary ||
      d.advice ||
      d.followUpDate ||
      d.diagnosis
  );
}

function formatFollowUpDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

interface PrescriptionRecordDetailsProps {
  record: any;
  compact?: boolean;
}

export const PrescriptionRecordDetails: React.FC<PrescriptionRecordDetailsProps> = ({
  record,
  compact = false,
}) => {
  const d = extractPrescriptionDetails(record);
  if (
    d.medications.length === 0 &&
    !d.medicationsSummary &&
    !d.advice &&
    !d.followUpDate &&
    !d.diagnosis
  ) {
    return null;
  }

  return (
    <div
      className={
        compact
          ? 'text-[11.5px] text-[#0F172A] space-y-2'
          : 'p-3 bg-blue-50/70 rounded-lg border border-blue-200 text-xs text-[#0F172A] space-y-2.5'
      }
    >
      {!compact && (d.rxNumber || d.diagnosis) && (
        <div className="space-y-0.5">
          <div className="font-semibold text-blue-900">
            Prescribed Medications {d.rxNumber ? `(${d.rxNumber})` : ''}
          </div>
          {d.diagnosis && (
            <div className="text-blue-950">
              <span className="font-medium text-blue-900">Clinical diagnosis:</span> {d.diagnosis}
            </div>
          )}
        </div>
      )}

      {d.medications.length > 0 ? (
        <div className="space-y-1.5">
          {compact && (
            <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
              <Pill className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Medications</span>
            </div>
          )}
          <div className="space-y-1">
            {d.medications.map((med, idx) => (
              <div
                key={`${med.name}-${idx}`}
                className={
                  compact
                    ? 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pl-1 text-[#0F172A]'
                    : 'p-2 bg-white/80 rounded border border-blue-100 space-y-0.5'
                }
              >
                <span className="font-semibold text-[#0F172A]">{med.name}</span>
                {compact ? (
                  <span className="text-[#475569]">
                    {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' · ')}
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-[#334155]">
                    {med.dosage && (
                      <span>
                        <span className="text-[#64748B]">Dosage:</span> {med.dosage}
                      </span>
                    )}
                    {med.frequency && (
                      <span>
                        <span className="text-[#64748B]">Frequency:</span> {med.frequency}
                      </span>
                    )}
                    {med.duration && (
                      <span>
                        <span className="text-[#64748B]">Duration:</span> {med.duration}
                      </span>
                    )}
                  </div>
                )}
                {med.instructions && (
                  <div className="text-[11px] text-[#475569] italic w-full">
                    Instructions: {med.instructions}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : d.medicationsSummary ? (
        <div className="text-[#0F172A]">
          {compact && <span className="font-semibold">Medications: </span>}
          {d.medicationsSummary}
        </div>
      ) : null}

      {d.advice && (
        <div
          className={
            compact
              ? 'pt-1.5 border-t border-[#E8ECF3] flex items-start gap-1.5 text-[#334155]'
              : 'pt-2 border-t border-blue-200/70 flex items-start gap-1.5 text-blue-950'
          }
        >
          <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[#0F172A]">Advice &amp; instructions:</span>{' '}
            <span>{d.advice}</span>
          </div>
        </div>
      )}

      {d.followUpDate && (
        <div
          className={
            compact
              ? 'pt-1 border-t border-[#E8ECF3] flex items-center gap-1.5 text-[#334155]'
              : 'pt-1.5 border-t border-blue-200/70 flex items-center gap-1.5 text-blue-950'
          }
        >
          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>
            <span className="font-semibold text-[#0F172A]">Follow-up date:</span>{' '}
            {formatFollowUpDate(d.followUpDate)}
          </span>
        </div>
      )}
    </div>
  );
};
