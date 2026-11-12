import React, { useState } from 'react';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Calendar, Building2, Stethoscope, Eye } from 'lucide-react';

export interface MedicalRecordDoc {
  id: string;
  patientId: string;
  type: string;
  title: string;
  hospitalName?: string;
  doctorName?: string;
  vitals?: any;
  fileUrl?: string | null;
  fileName?: string | null;
  createdAt?: string;
  sourceFileUrl?: string;
  attachments?: any[];
}

export interface HealthTimelineProps {
  records: any[];
  onSelectRecord: (record: any) => void;
}

export const HealthTimeline: React.FC<HealthTimelineProps> = ({ records, onSelectRecord }) => {
  const [filterTab, setFilterTab] = useState<'all' | 'prescription' | 'lab_report'>('all');

  const filtered = records.filter((r) => {
    if (filterTab === 'all') return true;
    return r.type === filterTab;
  });

  return (
    <div className="space-y-4 text-left">
      {/* Header & Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8ECF3] pb-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Health History Timeline</h2>
          <p className="text-xs text-[#64748B]">Chronological list of clinical consultations and lab reports.</p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-lg border border-[#E8ECF3]">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filterTab === 'all'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            All ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('prescription')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filterTab === 'prescription'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Prescriptions
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('lab_report')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              filterTab === 'lab_report'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Lab Reports
          </button>
        </div>
      </div>

      {/* Timeline List */}
      <div className="space-y-3">
        {filtered.map((record) => (
          <Card key={record.id} className="bg-white border-[#E8ECF3] hover:border-blue-300 transition-colors">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-[#0F172A]">{record.title}</h4>
                  <Badge variant="outline" className="capitalize text-xs">
                    {record.type.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#94A3B8]" />
                    {record.hospitalName || record.hospital_name || 'Hospital Facility'}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Stethoscope className="w-3.5 h-3.5 text-[#94A3B8]" />
                    {record.doctorName || record.doctor_name || 'Attending Physician'}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#94A3B8]" />
                    {record.createdAt ? new Date(record.createdAt).toLocaleDateString() : 'Recent'}
                  </span>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => onSelectRecord(record)}
                className="text-xs shrink-0 flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" /> View Record
              </Button>
            </CardContent>
          </Card>
        ))}

        {filtered.length === 0 && (
          <div className="text-center py-8 text-xs text-[#64748B] bg-[#F8FAFC] rounded-xl border border-dashed border-[#E8ECF3]">
            No records found for the selected category.
          </div>
        )}
      </div>
    </div>
  );
};
