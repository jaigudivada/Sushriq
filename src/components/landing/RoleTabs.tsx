import React from 'react';
import { useTranslation } from 'react-i18next';
import { TabsList, TabsTrigger } from '../ui/Tabs';
import { UserRole } from '../../context/AuthContext';

interface RoleTabsProps {
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
}

export const RoleTabs: React.FC<RoleTabsProps> = () => {
  const { t } = useTranslation();

  return (
    <TabsList className="mb-5 grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-white/50 backdrop-blur-sm p-1.5 border border-white/60 rounded-xl w-full">
      <TabsTrigger value="patient" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.patient')}
      </TabsTrigger>
      <TabsTrigger value="doctor" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.doctor')}
      </TabsTrigger>
      <TabsTrigger value="receptionist" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.receptionist')}
      </TabsTrigger>
      <TabsTrigger value="ambulance_provider" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.ambulance_provider')}
      </TabsTrigger>
      <TabsTrigger value="hospital_admin" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.hospital_admin')}
      </TabsTrigger>
      <TabsTrigger value="main_admin" className="text-[12.5px] font-medium py-2 px-3 whitespace-nowrap">
        {t('login.roles.main_admin')}
      </TabsTrigger>
    </TabsList>
  );
};
