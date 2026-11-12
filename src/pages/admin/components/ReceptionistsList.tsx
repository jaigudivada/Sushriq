import React from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { staffApi } from '../../../lib/api';

interface ReceptionistsListProps {
  receptionists: any[];
  hospitalId: string;
  onRefresh?: () => void;
}

export const ReceptionistsList: React.FC<ReceptionistsListProps> = ({ receptionists, onRefresh }) => {
  const handleToggle = async (id: string) => {
    try {
      await staffApi.toggleStatus(id);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error toggling receptionist status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this staff member?')) return;
    try {
      await staffApi.delete(id);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error deleting receptionist:', err);
    }
  };

  return (
    <div className="space-y-3 text-left">
      {receptionists.map((rec) => (
        <Card key={rec.id} className="bg-white border-[#E8ECF3]">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-[#0F172A]">{rec.name}</h4>
                <span className="text-[11px] bg-purple-50 text-purple-700 font-medium px-2 py-0.5 rounded border border-purple-200">
                  Front Desk Triage
                </span>
              </div>
              <p className="text-xs text-[#64748B]">{rec.email}</p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  rec.status === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {rec.status}
              </span>

              <button
                onClick={() => handleToggle(rec.id)}
                className="text-xs px-2.5 py-1 bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] font-medium rounded-lg transition-colors cursor-pointer"
              >
                {rec.status === 'active' ? 'Deactivate' : 'Activate'}
              </button>

              <button
                onClick={() => handleDelete(rec.id)}
                className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 font-medium rounded-lg transition-colors cursor-pointer"
              >
                Remove
              </button>
            </div>
          </CardContent>
        </Card>
      ))}

      {receptionists.length === 0 && (
        <Card className="bg-white border-[#E8ECF3]">
          <CardContent className="p-8 text-center text-xs text-[#64748B]">
            No receptionists assigned yet. Click "+ Add Receptionist" to assign staff.
          </CardContent>
        </Card>
      )}
    </div>
  );
};
