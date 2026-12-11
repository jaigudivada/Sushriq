import React from 'react';
import { Dialog } from '../ui/Dialog';
import { EmbeddedDocumentViewer } from './EmbeddedDocumentViewer';

export interface RecordDetailPanelProps {
  record: any | null;
  onClose: () => void;
}

export const RecordDetailPanel: React.FC<RecordDetailPanelProps> = ({ record, onClose }) => {
  if (!record) return null;

  const hasPrescriptionDetails = Boolean(
    record.vitals?.diagnosis || record.vitals?.medications || record.vitals?.rxNumber
  );

  return (
    <Dialog
      isOpen={!!record}
      onClose={onClose}
      title={record.type ? record.type.replace('_', ' ').toUpperCase() : 'Medical Record Details'}
    >
      <div className="space-y-4 text-left">
        {hasPrescriptionDetails ? (
          <div className="p-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] space-y-2.5 text-[13px] text-[#0A0A0C]">
            {record.vitals?.rxNumber && (
              <div className="font-mono text-[12px] font-semibold text-[#FF5C00]">
                Rx Number: {record.vitals.rxNumber}
              </div>
            )}
            {record.vitals?.diagnosis && (
              <div>
                <span className="font-semibold">Diagnosis:</span> {record.vitals.diagnosis}
              </div>
            )}
            {record.vitals?.medications && (
              <div>
                <span className="font-semibold">Medications:</span> {record.vitals.medications}
              </div>
            )}
            {record.vitals?.advice && (
              <div>
                <span className="font-semibold">Clinical Advice:</span> {record.vitals.advice}
              </div>
            )}
            {record.vitals?.followUpDate && (
              <div>
                <span className="font-semibold">Follow-up Date:</span> {record.vitals.followUpDate}
              </div>
            )}
          </div>
        ) : (
          <EmbeddedDocumentViewer
            fileUrl={record.fileUrl || record.sourceFileUrl}
            fileName={record.fileName || record.title}
          />
        )}
        <div className="flex justify-between items-center pt-2 border-t border-[#E8ECF3] text-xs text-[#64748B]">
          <span>Facility: {record.hospitalName || record.hospital_name || 'Hospital Facility'}</span>
          <span>Doctor: {record.doctorName || record.doctor_name || 'Attending Physician'}</span>
        </div>
      </div>
    </Dialog>
  );
};
