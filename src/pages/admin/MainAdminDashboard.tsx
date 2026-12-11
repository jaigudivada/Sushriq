import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/Tabs';
import { HospitalsManagement } from './tabs/HospitalsManagement';
import { HospitalAdminsManagement } from './tabs/HospitalAdminsManagement';
import { AllUsersManagement } from './tabs/AllUsersManagement';
import { MainAdminStats } from './components/MainAdminStats';
import { hospitalsApi } from '../../lib/api';

export const MainAdminDashboard: React.FC = () => {
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('hospitals');

  const fetchHospitals = async () => {
    try {
      const list = await hospitalsApi.list();
      setHospitals(list);
    } catch (err) {
      console.warn('Failed to load hospitals list:', err);
    }
  };

  useEffect(() => {
    fetchHospitals();
    const interval = setInterval(fetchHospitals, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <PageContainer roleName="Main System Administrator">
      <div className="space-y-6 font-sans text-left">
        {/* Real-Time Stats Overview */}
        <MainAdminStats hospitals={hospitals} />

        {/* Tabbed Management Workspace */}
        <div className="space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="hospitals">
                Hospital facilities ({hospitals.length})
              </TabsTrigger>
              <TabsTrigger value="admins">
                Hospital administrators
              </TabsTrigger>
              <TabsTrigger value="users">
                All users &amp; audit log
              </TabsTrigger>
            </TabsList>

            <TabsContent value="hospitals">
              <HospitalsManagement
                hospitals={hospitals}
                onRefresh={fetchHospitals}
              />
            </TabsContent>

            <TabsContent value="admins">
              <HospitalAdminsManagement hospitals={hospitals} />
            </TabsContent>

            <TabsContent value="users">
              <AllUsersManagement hospitals={hospitals} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </PageContainer>
  );
};

export default MainAdminDashboard;
