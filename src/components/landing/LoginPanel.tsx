import React, { useState } from 'react';
import { Tabs, TabsContent } from '../ui/Tabs';
import { Card } from '../ui/Card';
import { RoleTabs } from './RoleTabs';
import { PatientLoginForm } from './PatientLoginForm';
import { StaffLoginForm } from './StaffLoginForm';
import { DemoCredentialsButton } from '../DemoCredentialsButton';
import { UserRole } from '../../context/AuthContext';

export const LoginPanel: React.FC = () => {
  const [activeRole, setActiveRole] = useState<UserRole>('patient');

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left">
      <div className="lg:col-span-7 w-full">
        <Card className="p-6 sm:p-8 text-left">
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
        </Card>
      </div>

      <div className="lg:col-span-5 w-full">
        <Card className="p-6 sm:p-7 text-left">
          <DemoCredentialsButton />
        </Card>
      </div>
    </div>
  );
};
