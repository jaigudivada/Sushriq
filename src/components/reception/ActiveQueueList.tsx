import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { queueApi } from '../../lib/api';
import { Users, Bed, CheckCircle2 } from 'lucide-react';

interface ActiveQueueListProps {
  hospitalId: string;
}

export const ActiveQueueList: React.FC<ActiveQueueListProps> = ({ hospitalId }) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchQueue = async () => {
    if (!hospitalId) return;
    try {
      const data = await queueApi.getHospitalQueue(hospitalId);
      setSessions(data);
    } catch (err) {
      console.warn('Queue fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 4000);
    return () => clearInterval(interval);
  }, [hospitalId]);

  const handleStatusChange = async (sessionId: string, newStatus: string) => {
    setUpdatingId(sessionId);
    setActionError(null);
    try {
      await queueApi.updateStatus(sessionId, newStatus);
      await fetchQueue();
    } catch (err: any) {
      console.error('Failed to update session status:', err);
      setActionError(err?.message || 'Failed to update visit status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'waiting':
        return <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">Waiting</Badge>;
      case 'registered':
        return <Badge variant="outline" className="border-slate-300 text-slate-700">Registered</Badge>;
      case 'checked_in':
        return <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">Checked In</Badge>;
      case 'consulted':
        return <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-emerald-200">Consulted</Badge>;
      case 'admitted':
        return <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200">Admitted</Badge>;
      case 'completed':
        return <Badge variant="outline" className="border-emerald-300 text-emerald-800">Completed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
          <CardTitle className="text-base flex items-center gap-2 text-[#0F172A]">
            <Users className="w-4 h-4 text-[#2563EB]" />
            <span>Hospital Active OPD Queue</span>
          </CardTitle>
          <Badge variant="secondary" className="bg-[#F1F5F9] text-[#0F172A] self-start sm:self-auto shrink-0">
            {sessions.length} Active Sessions
          </Badge>
        </div>
        <CardDescription>
          Real-time live queue of checked-in, consulted, and admitted patients for this hospital.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {actionError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-2.5 text-xs">
            {actionError}
          </div>
        )}
        {loading ? (
          <div className="text-center py-6 text-xs text-[#1E293B]">Loading active queue...</div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#1E293B] bg-[#F8FAFC] rounded-xl border border-dashed border-[#E8ECF3]">
            No active patient visits currently in queue for this hospital.
          </div>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="bg-[#F8FAFC] border border-[#E8ECF3] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#0F172A] text-sm">
                      {s.patient_name || s.patientName || 'Patient'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {s.op_number || s.opNumber}
                    </span>
                    {getStatusBadge(s.status)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#1E293B] text-[11px]">
                    <span>Phone: {s.patient_phone || s.patientPhone || 'N/A'}</span>
                    <span className="hidden sm:inline">•</span>
                    <span>Doctor: <strong className="text-[#0F172A]">{s.doctor_name || s.doctorName || 'Unassigned'}</strong></span>
                  </div>
                </div>

                {/* Status Advancement Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {s.status === 'consulted' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updatingId === s.id}
                        className="text-amber-700 border-amber-300 hover:bg-amber-50 gap-1 text-[11px]"
                        onClick={() => handleStatusChange(s.id, 'admitted')}
                      >
                        <Bed className="w-3.5 h-3.5" /> Admit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updatingId === s.id}
                        className="text-slate-700 border-slate-300 hover:bg-slate-100 gap-1 text-[11px]"
                        onClick={() => handleStatusChange(s.id, 'completed')}
                      >
                        Complete Visit
                      </Button>
                    </>
                  )}

                  {(s.status === 'waiting' || s.status === 'checked_in' || s.status === 'registered') && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updatingId === s.id}
                      className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1 text-[11px]"
                      onClick={() => handleStatusChange(s.id, 'consulted')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> {updatingId === s.id ? 'Updating...' : 'Mark Consulted'}
                    </Button>
                  )}

                  {s.status === 'admitted' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updatingId === s.id}
                      className="text-slate-700 border-slate-300 hover:bg-slate-100 gap-1 text-[11px]"
                      onClick={() => handleStatusChange(s.id, 'completed')}
                    >
                      Discharge & Complete
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
