import React from 'react';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ReadAloudButton } from '../ui/ReadAloudButton';
import { Clock, Building2, Stethoscope, CheckCircle2 } from 'lucide-react';

interface VisitStatusCardProps {
  session: any | null;
}

export const VisitStatusCard: React.FC<VisitStatusCardProps> = ({ session }) => {
  if (!session) {
    return (
      <Card className="bg-white border-[#E8ECF3] text-left">
        <CardContent className="p-5 text-center text-xs text-[#1E293B] space-y-1">
          <Clock className="w-5 h-5 text-[#334155] mx-auto mb-1" />
          <p className="font-semibold text-[#0F172A]">No Active OPD Visit Session</p>
          <p className="text-[11px] text-[#1E293B]">
            Visit reception desk at any affiliated hospital to check in for consultation.
          </p>
        </CardContent>
      </Card>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'waiting':
        return <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">Waiting in Queue</Badge>;
      case 'registered':
        return <Badge variant="outline" className="border-slate-300 text-slate-700">Registered</Badge>;
      case 'checked_in':
        return <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200">Checked In (In Queue)</Badge>;
      case 'consulted':
        return (
          <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border-emerald-200 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Consulted
          </Badge>
        );
      case 'admitted':
        return <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200">Admitted</Badge>;
      case 'completed':
        return (
          <Badge variant="outline" className="border-emerald-300 text-emerald-800 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Completed
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardContent className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8ECF3] pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-lg font-bold text-[#2563EB]">{session.op_number || session.opNumber}</span>
            {getStatusBadge(session.status)}
          </div>
          <div className="flex items-center gap-2">
            <ReadAloudButton
              compact
              text={`OP ${session.op_number || session.opNumber}. ${session.status}. ${session.hospital_name || session.hospitalName || ''}. ${session.doctor_name || session.doctorName || ''}`}
            />
            <span className="text-xs text-[#1E293B]">Live OPD Token</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#1E293B]">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#334155]" />
            <span>Facility: <strong className="text-[#0F172A]">{session.hospital_name || session.hospitalName || 'Affiliated Hospital'}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#334155]" />
            <span>Attending: <strong className="text-[#0F172A]">{session.doctor_name || session.doctorName || 'Assigned Physician'}</strong></span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
