import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { doctorApi } from '../../lib/api';

interface DoctorQueueProps {
  hospitalId: string;
  doctorId: string;
  onSelectPatient: (opNumber: string) => void;
}

export const DoctorQueue: React.FC<DoctorQueueProps> = ({
  onSelectPatient,
}) => {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchQueue = async () => {
    try {
      const data = await doctorApi.getQueue();
      setEntries(data);
    } catch (err) {
      console.warn('Failed to load doctor queue:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Card className="bg-white border-[#E8ECF3]">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <CardTitle className="text-base text-[#0F172A]">
            Today's OPD Consultation Queue
          </CardTitle>
          <span className="text-xs font-semibold text-[#1E293B] shrink-0">
            {entries.length} Assigned Patients
          </span>
        </div>
        <CardDescription>
          Checked-in patients waiting for OPD consultation. Click "View Records" to open clinical history and vitals.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="text-center py-6 text-xs text-[#1E293B]">Loading consultation queue...</div>
        ) : entries.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#1E293B] bg-[#F8FAFC] rounded-xl border border-dashed border-[#E8ECF3]">
            No patients currently waiting in your OPD queue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="bg-[#F8FAFC] border border-[#E8ECF3] hover:border-blue-400 rounded-xl p-4 space-y-3 transition-colors flex flex-col justify-between"
              >
                <div className="space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A] text-sm">
                      {entry.patient_name || 'Patient'}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      {entry.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-[#1E293B]">
                    <div>
                      <span className="text-[#334155]">OP Number:</span>{' '}
                      <span className="font-mono font-bold text-[#2563EB] ml-1">{entry.op_number}</span>
                    </div>
                    <div>
                      <span className="text-[#334155]">Demographics:</span> {entry.patient_age} yrs • {entry.patient_gender} • {entry.patient_blood_group}
                    </div>
                    <div>
                      <span className="text-[#334155]">Phone:</span> {entry.patient_phone || 'N/A'}
                    </div>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="primary"
                  className="w-full mt-2"
                  onClick={() => onSelectPatient(entry.op_number)}
                >
                  View Records & Clinical History
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
