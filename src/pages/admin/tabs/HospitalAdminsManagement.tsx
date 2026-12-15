import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { CreateHospitalAdminModal } from '../modals/CreateHospitalAdminModal';
import { staffApi } from '../../../lib/api';

interface HospitalAdminsManagementProps {
  hospitals: any[];
}

export const HospitalAdminsManagement: React.FC<HospitalAdminsManagementProps> = ({
  hospitals,
}) => {
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadAdmins = async () => {
    try {
      const list = await staffApi.list(undefined, 'hospital_admin');
      setAdmins(list);
    } catch (err) {
      console.error('Error fetching hospital admins:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  return (
    <div className="space-y-6 text-left">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Hospital Administrators</h2>
          <p className="text-xs text-[#1E293B]">Facility administrative accounts and access rights.</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowCreateModal(true)}
        >
          + Add Hospital Admin
        </Button>
      </div>

      {showCreateModal && (
        <CreateHospitalAdminModal
          hospitals={hospitals}
          onClose={() => setShowCreateModal(false)}
          onSuccess={loadAdmins}
        />
      )}

      {loading ? (
        <Card className="bg-white border-[#E8ECF3]">
          <CardContent className="p-8 text-center text-xs text-[#1E293B]">
            Loading hospital administrators...
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {admins.map((admin) => {
            const assignedHosp = hospitals.find((h) => h.id === admin.hospitalId || h.id === admin.hospital_id);
            return (
              <Card key={admin.id} className="bg-white border-[#E8ECF3]">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#0F172A]">{admin.name}</h4>
                      <span className="text-[11px] bg-blue-50 text-[#2563EB] font-medium px-2 py-0.5 rounded border border-blue-200">
                        {assignedHosp?.name || `Hospital: ${admin.hospitalId || admin.hospital_id || 'System'}`}
                      </span>
                    </div>
                    <p className="text-xs text-[#1E293B] mt-0.5">{admin.email}</p>
                  </div>

                  <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full capitalize self-start sm:self-center shrink-0">
                    {admin.status || 'active'}
                  </span>
                </CardContent>
              </Card>
            );
          })}

          {admins.length === 0 && (
            <Card className="bg-white border-[#E8ECF3]">
              <CardContent className="p-12 text-center text-xs text-[#1E293B]">
                No hospital administrators found. Click "+ Add Hospital Admin" to provision an account.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
