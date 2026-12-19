import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { doctorApi, queueApi } from '../../lib/api';
import { CheckCircle2, AlertCircle } from 'lucide-react';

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
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchQueue = async () => {
    try {
      const data = await doctorApi.getQueue();
      setEntries(data.filter((e: any) => e.status !== 'completed' && e.status !== 'cancelled'));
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

  const handleUpdateStatus = async (entryId: string, nextStatus: 'consulted' | 'completed') => {
    setUpdatingId(entryId);
    setActionError(null);
    try {
      await queueApi.updateStatus(entryId, nextStatus);
      setEntries((prev) =>
        nextStatus === 'completed'
          ? prev.filter((e) => e.id !== entryId)
          : prev.map((e) => (e.id === entryId ? { ...e, status: nextStatus } : e))
      );
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update patient visit status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const getBadgeClasses = (status: string) => {
    if (status === 'consulted') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'admitted') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  return (
    <Card className="bg-white border-[#E8ECF3]">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <CardTitle className="text-base text-[#0F172A]">
            Today's OPD Consultation Queue
          </CardTitle>
          <span className="text-xs font-semibold text-[#1E293B] shrink-0">
            {entries.length} Active Patient{entries.length === 1 ? '' : 's'}
          </span>
        </div>
        <CardDescription>
          Checked-in patients waiting for OPD consultation. Review records and click "Mark Consulted" or "Complete Visit" after seeing the patient.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {actionError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-2.5 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {loading ? (
          <div className="text-center py-6 text-xs text-[#1E293B]">Loading consultation queue...</div>
        ) : entries.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#1E293B] bg-[#F8FAFC] rounded-xl border border-dashed border-[#E8ECF3]">
            No patients currently waiting in your OPD queue.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => {
              const isWaiting =
                entry.status === 'waiting' ||
                entry.status === 'checked_in' ||
                entry.status === 'registered';
              const isBusy = updatingId === entry.id;

              return (
                <div
                  key={entry.id}
                  className="bg-[#F8FAFC] border border-[#E8ECF3] hover:border-blue-400 rounded-xl p-4 space-y-3 transition-colors flex flex-col justify-between"
                >
                  <div className="space-y-2 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A] text-sm">
                        {entry.patient_name || 'Patient'}
                      </span>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full border capitalize shrink-0 ${getBadgeClasses(
                          entry.status
                        )}`}
                      >
                        {(entry.status || 'waiting').replace('_', ' ')}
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

                  <div className="flex flex-wrap gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      onClick={() => onSelectPatient(entry.op_number)}
                    >
                      View Records & Clinical History
                    </Button>
                    {isWaiting && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1"
                        onClick={() => handleUpdateStatus(entry.id, 'consulted')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isBusy ? 'Updating...' : 'Mark Consulted'}
                      </Button>
                    )}
                    {entry.status === 'consulted' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        className="text-slate-700 border-slate-300 hover:bg-slate-100"
                        onClick={() => handleUpdateStatus(entry.id, 'completed')}
                      >
                        {isBusy ? 'Closing...' : 'Complete Visit'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
