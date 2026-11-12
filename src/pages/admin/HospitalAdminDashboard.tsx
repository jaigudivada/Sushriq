import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { useAuth } from '../../context/AuthContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import { StaffManagement } from './tabs/StaffManagement';
import { PatientsManagement } from './tabs/PatientsManagement';
import { HospitalAdminStats } from './components/HospitalAdminStats';
import { hospitalsApi, staffApi, queueApi } from '../../lib/api';

export const HospitalAdminDashboard: React.FC = () => {
  const { hospitalId } = useAuth();
  const [hospital, setHospital] = useState<any | null>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('staff');

  const targetHospitalId = hospitalId || '';

  const loadData = async () => {
    if (!targetHospitalId) return;
    try {
      const [hospList, staffList, queueList] = await Promise.all([
        hospitalsApi.list(),
        staffApi.list(targetHospitalId),
        queueApi.getHospitalQueue(targetHospitalId).catch(() => []),
      ]);

      const found = hospList.find((h: any) => h.id === targetHospitalId);
      if (found) setHospital(found);
      setStaff(staffList);
      setSessions(queueList);
    } catch (err) {
      console.warn('Hospital admin data load note:', err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, [targetHospitalId]);

  return (
    <PageContainer roleName="Hospital Administrator">
      <div className="space-y-6 font-sans text-left">
        {/* Banner */}
        <div className="border border-[#E8ECF3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shadow-sm">
          <div className="space-y-1">
            <h1 className="text-18 font-semibold text-[#0F172A]">Hospital administration portal</h1>
            <p className="text-13 text-[#64748B]">
              Manage staff accounts, credentials, and track live clinical sessions for {hospital?.name || 'your hospital facility'}.
            </p>
          </div>

          {hospital && (
            <div className="flex items-center gap-2 text-13 text-[#64748B]">
              <span className="font-medium text-[#0F172A]">{hospital.name}</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-11 font-medium bg-[#F1F5F9] border border-[#E8ECF3] text-[#0F172A]">
                {hospital.status || 'active'}
              </span>
            </div>
          )}
        </div>

        {/* Real-Time Facility Stats */}
        <HospitalAdminStats staff={staff} sessions={sessions} />

        {/* Tabbed Hospital Management Workspace */}
        <div className="space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="staff">
                Staff roster ({staff.length})
              </TabsTrigger>
              <TabsTrigger value="patients">
                Patient directory ({sessions.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="staff">
              <StaffManagement
                staff={staff}
                hospitalId={targetHospitalId}
              />
            </TabsContent>

            <TabsContent value="patients">
              <PatientsManagement
                sessions={sessions}
                hospitalId={targetHospitalId}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </PageContainer>
  );
};

export default HospitalAdminDashboard;
