import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { RecordDetailPanel } from '../../../components/patient/RecordDetailPanel';
import { patientApi } from '../../../lib/api';
import { Eye, FileText } from 'lucide-react';

interface PatientDetailsPanelProps {
  session: any;
  hospitalId: string;
}

export const PatientDetailsPanel: React.FC<PatientDetailsPanelProps> = ({
  session,
}) => {
  const [patient, setPatient] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);

  const patientId = session?.patientId || session?.patient_id;

  useEffect(() => {
    if (!patientId) return;

    async function loadPatient() {
      setLoading(true);
      try {
        const p = await patientApi.getConsentedSummary(patientId);
        setPatient(p);
      } catch (err) {
        console.error('Error fetching patient details:', err);
      } finally {
        setLoading(false);
      }
    }

    loadPatient();
  }, [patientId]);

  if (loading) {
    return (
      <Card className="bg-white border-[#E8ECF3]">
        <CardContent className="p-6 text-center text-xs text-[#1E293B]">
          Loading patient records...
        </CardContent>
      </Card>
    );
  }

  const allergies = patient?.allergies || [];

  return (
    <Card className="bg-white border-[#E8ECF3] space-y-4 text-left">
      <CardHeader className="border-b border-[#E8ECF3] pb-3">
        <CardTitle className="text-sm font-semibold text-[#0F172A]">
          Active Patient File
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        <div>
          <h4 className="text-base font-bold text-[#0F172A]">
            {patient?.name || session.patientName || session.patient_name || 'Patient'}
          </h4>
          <p className="text-[#1E293B] font-medium mt-0.5">
            Phone: {patient?.phone || session.patientPhone || session.patient_phone || '—'}
          </p>
        </div>

        <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#E8ECF3] space-y-2">
          <div className="flex justify-between">
            <span className="text-[#1E293B]">Blood Group:</span>
            <span className="font-bold text-[#0F172A]">{patient?.bloodGroup || patient?.blood_group || 'O+'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#1E293B]">Age:</span>
            <span className="font-bold text-[#0F172A]">{patient?.age || 28} Yrs</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#1E293B]">OP Number:</span>
            <span className="font-bold text-[#2563EB] font-mono">{session.opNumber || session.op_number || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#1E293B]">Visit Status:</span>
            <span className="font-semibold capitalize text-amber-700">
              {(session.status || 'checked_in').replace('_', ' ')}
            </span>
          </div>
        </div>

        {allergies.length > 0 && (
          <div className="bg-red-50 p-3 rounded-xl border border-red-200">
            <span className="font-bold text-red-900 block mb-1">Medical Allergies:</span>
            <p className="text-red-800 font-medium">
              {allergies.map((a: any) => typeof a === 'string' ? a : a.allergen).join(', ')}
            </p>
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-[#E8ECF3]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
              Stored Medical Records ({patient?.records?.length || 0})
            </span>
          </div>

          {!patient?.records || patient.records.length === 0 ? (
            <p className="text-[#64748B] text-[11px] py-2">
              No clinical records stored for this patient yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {patient.records.map((rec: any) => (
                <div
                  key={rec.id}
                  className="p-2.5 bg-[#F8FAFC] border border-[#E8ECF3] rounded-lg flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] truncate">{rec.title}</div>
                    <div className="text-[11px] text-[#64748B] capitalize">
                      {(rec.type || 'record').replace(/_/g, ' ')}
                      {rec.createdAt ? ` · ${new Date(rec.createdAt).toLocaleDateString()}` : ''}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedRecord(rec)}
                    className="text-[11px] shrink-0 flex items-center gap-1"
                  >
                    <Eye className="w-3 h-3" /> View
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      {selectedRecord && (
        <RecordDetailPanel
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </Card>
  );
};
