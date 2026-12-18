import React, { useState } from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { CreateHospitalModal } from '../modals/CreateHospitalModal';
import { hospitalsApi } from '../../../lib/api';

interface HospitalsManagementProps {
  hospitals: any[];
  onRefresh?: () => void;
}

export const HospitalsManagement: React.FC<HospitalsManagementProps> = ({
  hospitals,
  onRefresh,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);

  const handleToggle = async (id: string, currentStatus: string) => {
    try {
      await hospitalsApi.toggleStatus(id, currentStatus);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error toggling hospital status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this hospital facility?')) return;
    try {
      await hospitalsApi.delete(id);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Error deleting hospital:', err);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Hospital Directory</h2>
          <p className="text-xs text-[#1E293B]">Manage network facilities and clinical operational status.</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowCreateModal(true)}
        >
          + Add New Hospital
        </Button>
      </div>

      {showCreateModal && (
        <CreateHospitalModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={onRefresh}
        />
      )}

      <div className="grid grid-cols-1 gap-4">
        {hospitals.map((hospital) => (
          <Card key={hospital.id} className="bg-white border-[#E8ECF3]">
            <CardContent className="p-5">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                <div className="space-y-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-base text-[#0F172A]">{hospital.name}</h3>
                      <span className="text-xs font-mono text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {hospital.code}
                      </span>
                    </div>
                    <p className="text-xs text-[#334155] font-medium mt-0.5">
                      {hospital.city && !hospital.address?.toLowerCase().includes(hospital.city.toLowerCase())
                        ? `${hospital.address}, ${hospital.city}`
                        : hospital.address}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1E293B]">
                    <span>📞 {hospital.contactNumber || hospital.contact_number || 'N/A'}</span>
                    <span>📧 {hospital.email || 'N/A'}</span>
                  </div>

                  {hospital.departments && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(Array.isArray(hospital.departments)
                        ? hospital.departments
                        : typeof hospital.departments === 'string'
                        ? JSON.parse(hospital.departments || '[]')
                        : []
                      ).map((dept: string) => (
                        <span
                          key={dept}
                          className="text-[11px] bg-[#F1F5F9] text-[#0F172A] px-2.5 py-0.5 rounded-md font-medium"
                        >
                          {dept}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-end gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-start">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                      hospital.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {hospital.status}
                  </span>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleToggle(hospital.id, hospital.status || 'active')}
                      className="text-xs px-2.5 py-1 bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] font-medium rounded-lg cursor-pointer transition-colors"
                    >
                      {hospital.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => handleDelete(hospital.id)}
                      className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 font-medium rounded-lg cursor-pointer transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
