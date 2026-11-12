import React from 'react';
import { StatRow } from '../../../components/ui/StatRow';

interface MainAdminStatsProps {
  hospitals: any[];
}

export const MainAdminStats: React.FC<MainAdminStatsProps> = ({ hospitals }) => {
  const activeHospitals = hospitals.filter((h) => h.status === 'active').length;
  const totalDepartments = hospitals.reduce(
    (acc, h) => acc + (h.departments?.length || 0),
    0
  );

  return (
    <StatRow
      stats={[
        { label: 'Total facilities', value: String(hospitals.length) },
        { label: 'Active network', value: String(activeHospitals) },
        { label: 'Clinical departments', value: String(totalDepartments) },
      ]}
    />
  );
};
