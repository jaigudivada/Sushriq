import React from 'react';
import { StatRow } from '../../../components/ui/StatRow';

interface HospitalAdminStatsProps {
  staff: any[];
  sessions: any[];
}

export const HospitalAdminStats: React.FC<HospitalAdminStatsProps> = ({
  staff,
  sessions,
}) => {
  const doctorsCount = staff.filter((s) => s.role === 'doctor').length;
  const receptionistsCount = staff.filter((s) => s.role === 'receptionist').length;
  const activeSessionsCount = sessions.filter((s) =>
    ['registered', 'checked_in', 'consulted'].includes(s.status)
  ).length;

  return (
    <StatRow
      stats={[
        { label: 'Active physicians', value: String(doctorsCount) },
        { label: 'Desk reception staff', value: String(receptionistsCount) },
        { label: "Today's patient visits", value: String(activeSessionsCount) },
      ]}
    />
  );
};
