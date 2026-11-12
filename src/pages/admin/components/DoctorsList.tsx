import React from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { staffApi } from '../../../lib/api';

interface DoctorsListProps {
  doctors: any[];
  hospitalId: string;
  onRefresh?: () => void;
}

export const DoctorsList: React.FC<DoctorsListProps> = ({ doctors, onRefresh }) => {
  const handleToggle = async (id: string) => {
    try {
      await staffApi.toggleStatus(id);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error toggling doctor status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this doctor from the roster?')) return;
    try {
      await staffApi.delete(id);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error deleting doctor:', err);
    }
  };

  return (
    <div className="space-y-3 text-left">
      {doctors.map((doc) => (
        <Card key={doc.id} className="bg-white border-[#E8ECF3]">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-[#0F172A]">{doc.name}</h4>
                <span className="text-[11px] bg-blue-50 text-[#2563EB] font-medium px-2 py-0.5 rounded border border-blue-200">
                  {doc.specialty || 'General Medicine'}
                </span>
              </div>
              <p className="text-xs text-[#64748B]">{doc.email}</p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  doc.status === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {doc.status}
              </span>

              <button
                onClick={() => handleToggle(doc.id)}
                className="text-xs px-2.5 py-1 bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] font-medium rounded-lg transition-colors cursor-pointer"
              >
                {doc.status === 'active' ? 'Deactivate' : 'Activate'}
              </button>

              <button
                onClick={() => handleDelete(doc.id)}
                className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 font-medium rounded-lg transition-colors cursor-pointer"
              >
                Remove
              </button>
            </div>
          </CardContent>
        </Card>
      ))}

      {doctors.length === 0 && (
        <Card className="bg-white border-[#E8ECF3]">
          <CardContent className="p-8 text-center text-xs text-[#64748B]">
            No doctors on roster yet. Click "+ Add Doctor" to assign physicians.
          </CardContent>
        </Card>
      )}
    </div>
  );
};
