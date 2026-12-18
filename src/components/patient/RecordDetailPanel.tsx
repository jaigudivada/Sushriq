import React from 'react';
import { Dialog } from '../ui/Dialog';
import { EmbeddedDocumentViewer } from './EmbeddedDocumentViewer';

export interface RecordDetailPanelProps {
  record: any | null;
  onClose: () => void;
}

export const RecordDetailPanel: React.FC<RecordDetailPanelProps> = ({ record, onClose }) => {
  if (!record) return null;

  const fileUrl = record.fileUrl || record.sourceFileUrl || record.filePath || null;
  const hospitalName = record.hospitalName || record.hospital_name || 'Hospital Facility';
  const doctorName = record.doctorName || record.doctor_name || 'Attending Physician';
  const v = record.vitals || {};

  const vitalItems: Array<{ label: string; value: string }> = [];
  if (v.bloodPressure || v.bp) vitalItems.push({ label: 'BP', value: String(v.bloodPressure || v.bp) });
  if (v.heartRate || v.pulse) vitalItems.push({ label: 'Pulse', value: `${v.heartRate || v.pulse} bpm` });
  if (v.temperature || v.temp) vitalItems.push({ label: 'Temp', value: `${v.temperature || v.temp}°F` });
  if (v.spo2) vitalItems.push({ label: 'SpO2', value: `${v.spo2}%` });
  if (v.weight) vitalItems.push({ label: 'Weight', value: `${v.weight} kg` });
  if (v.totalCholesterol) vitalItems.push({ label: 'Total Cholesterol', value: String(v.totalCholesterol) });
  if (v.ldl) vitalItems.push({ label: 'LDL', value: String(v.ldl) });
  if (v.hba1c) vitalItems.push({ label: 'HbA1c', value: String(v.hba1c) });

  return (
    <Dialog
      isOpen={!!record}
      onClose={onClose}
      title={record.type ? record.type.replace(/_/g, ' ').toUpperCase() : 'Medical Record Details'}
    >
      <div className="space-y-4 text-left">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#0F172A]">{record.title}</h3>
          {record.createdAt && (
            <p className="text-xs text-[#64748B]">
              Recorded on {new Date(record.createdAt).toLocaleString()}
            </p>
          )}
        </div>

        {vitalItems.length > 0 && (
          <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E8ECF3] grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-[#1E293B]">
            {vitalItems.map((item) => (
              <div key={item.label}>
                <span className="text-[#64748B]">{item.label}:</span>{' '}
                <span className="font-semibold text-[#0F172A]">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        {v.medicationsSummary && (
          <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-200 text-xs text-[#0F172A] space-y-1">
            <div className="font-semibold text-blue-900">
              Prescribed Medications {v.rxNumber ? `(${v.rxNumber})` : ''}
            </div>
            <p className="text-blue-950">{v.medicationsSummary}</p>
          </div>
        )}

        <EmbeddedDocumentViewer
          primaryUrl={fileUrl}
          docTypeLabel={record.fileName || record.title}
          hospitalName={hospitalName}
        />

        <div className="flex justify-between items-center pt-2 border-t border-[#E8ECF3] text-xs text-[#1E293B]">
          <span>Facility: {hospitalName}</span>
          <span>Doctor: {doctorName}</span>
        </div>
      </div>
    </Dialog>
  );
};
