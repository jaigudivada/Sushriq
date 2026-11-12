import React from 'react';
import { TabsList, TabsTrigger } from '../ui/Tabs';
import { UserRole } from '../../context/AuthContext';

interface RoleTabsProps {
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
}

export const RoleTabs: React.FC<RoleTabsProps> = () => {
  return (
    <TabsList className="mb-4 grid grid-cols-3 sm:grid-cols-5 gap-1 bg-[#F8FAFC] p-1 border border-[#E8ECF3] rounded-lg w-full">
      <TabsTrigger value="patient" className="text-[13px] py-1.5 px-2">
        Patient
      </TabsTrigger>
      <TabsTrigger value="doctor" className="text-[13px] py-1.5 px-2">
        Doctor
      </TabsTrigger>
      <TabsTrigger value="receptionist" className="text-[13px] py-1.5 px-2">
        Reception
      </TabsTrigger>
      <TabsTrigger value="main_admin" className="text-[13px] py-1.5 px-2">
        Admin
      </TabsTrigger>
      <TabsTrigger value="hospital_admin" className="text-[13px] py-1.5 px-2">
        Hospital
      </TabsTrigger>
    </TabsList>
  );
};
