import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { CheckInFlow } from '../../components/reception/CheckInFlow';
import { ActiveQueueList } from '../../components/reception/ActiveQueueList';
import { FileManagementPanel } from '../../components/reception/FileManagementPanel';
import { useAuth } from '../../context/AuthContext';
import { hospitalsApi } from '../../lib/api';

export default function ReceptionDashboard() {
  const { user, hospitalId: authHospitalId } = useAuth();
  const [hospital, setHospital] = useState<any | null>(null);

  const targetHospitalId = user?.hospitalId || authHospitalId || '';

  useEffect(() => {
    async function loadHospital() {
      if (!targetHospitalId) return;
      try {
        const list = await hospitalsApi.list();
        const found = list.find((h: any) => h.id === targetHospitalId);
        if (found) setHospital(found);
      } catch (err) {
        console.warn('Reception hospital load note:', err);
      }
    }
    loadHospital();
  }, [targetHospitalId]);

  const hospitalId = hospital?.id || targetHospitalId;
  const hospitalName = hospital?.name || 'Apollo Health City';
  const staffId = user?.id || '';

  return (
    <PageContainer roleName="Receptionist">
      <div className="space-y-6 font-sans text-left">
        {/* Banner */}
        <div className="border border-[#E8ECF3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shadow-sm">
          <div className="space-y-1">
            <h1 className="text-18 font-semibold text-[#0F172A]">Front Desk Reception</h1>
            <p className="text-13 text-[#64748B]">
              Verify patient mobile identity, generate transactional OP numbers, manage live OPD queue, and attach clinical documents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-13 text-[#64748B]">
            {hospitalName && (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#0F172A]">{hospitalName}</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-11 font-medium bg-[#F1F5F9] border border-[#E8ECF3] text-[#0F172A]">
                  {hospital?.status || 'active'}
                </span>
              </div>
            )}
            {user && (
              <span className="font-medium text-[#0F172A] border-l border-[#E8ECF3] pl-3">
                {user.name}
              </span>
            )}
          </div>
        </div>

        {/* 2-Column Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <CheckInFlow hospitalId={hospitalId} hospitalName={hospitalName} />
            <ActiveQueueList hospitalId={hospitalId} />
          </div>

          <div className="space-y-6">
            <FileManagementPanel hospitalId={hospitalId} staffId={staffId} />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
