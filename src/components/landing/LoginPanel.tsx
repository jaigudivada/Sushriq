import React, { useState } from 'react';
import { Tabs, TabsContent } from '../ui/Tabs';
import { RoleTabs } from './RoleTabs';
import { PatientLoginForm } from './PatientLoginForm';
import { StaffLoginForm } from './StaffLoginForm';
import { DemoCredentialsButton } from '../DemoCredentialsButton';
import { UserRole } from '../../context/AuthContext';

export const LoginPanel: React.FC = () => {
  const [activeRole, setActiveRole] = useState<UserRole>('patient');

  return (
    <div className="w-full text-left space-y-4">
      <Tabs value={activeRole} onValueChange={(val) => setActiveRole(val as UserRole)} variant="segmented">
        <RoleTabs activeRole={activeRole} onRoleChange={(r) => setActiveRole(r)} />

        <TabsContent value="patient">
          <PatientLoginForm />
        </TabsContent>

        <TabsContent value="doctor">
          <StaffLoginForm role="doctor" />
        </TabsContent>

        <TabsContent value="receptionist">
          <StaffLoginForm role="receptionist" />
        </TabsContent>

        <TabsContent value="main_admin">
          <StaffLoginForm role="main_admin" />
        </TabsContent>

        <TabsContent value="hospital_admin">
          <StaffLoginForm role="hospital_admin" />
        </TabsContent>

        <TabsContent value="ambulance_provider">
          <StaffLoginForm role="ambulance_provider" />
        </TabsContent>
      </Tabs>

      {/* Clean static inline demo accounts: NO OVERLAY, NO POPUP, NO GRADIENT */}
      <DemoCredentialsButton />
    </div>
  );
};
