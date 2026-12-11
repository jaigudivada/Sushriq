import React from 'react';
import { Dialog } from '../ui/Dialog';
import { EmbeddedDocumentViewer } from './EmbeddedDocumentViewer';

export interface RecordDetailPanelProps {
  record: any | null;
  onClose: () => void;
}

export const RecordDetailPanel: React.FC<RecordDetailPanelProps> = ({ record, onClose }) => {
  if (!record) return null;

  return (
    <Dialog
      isOpen={!!record}
      onClose={onClose}
      title={record.type ? record.type.replace('_', ' ').toUpperCase() : 'Medical Record Details'}
    >
      <div className="space-y-4 text-left">
        <EmbeddedDocumentViewer
          fileUrl={record.fileUrl || record.sourceFileUrl}
          fileName={record.fileName || record.title}
        />
        <div className="flex justify-between items-center pt-2 border-t border-[#E8ECF3] text-xs text-[#64748B]">
          <span>Facility: {record.hospitalName || record.hospital_name || 'Hospital Facility'}</span>
          <span>Doctor: {record.doctorName || record.doctor_name || 'Attending Physician'}</span>
        </div>
      </div>
    </Dialog>
  );
};
