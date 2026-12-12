import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import PatientDashboard from '../pages/patient/PatientDashboard';
import DoctorDashboard from '../pages/doctor/DoctorDashboard';
import DoctorPatientDetail from '../pages/doctor/DoctorPatientDetail';
import ReceptionDashboard from '../pages/reception/ReceptionDashboard';
import AdminDashboard from '../pages/admin/AdminDashboard';
import MainAdminDashboard from '../pages/admin/MainAdminDashboard';
import HospitalAdminDashboard from '../pages/admin/HospitalAdminDashboard';
import ProfilePage from '../pages/profile/ProfilePage';
import ForbiddenPage from '../pages/ForbiddenPage';

import ProcedurePricingPage from '../pages/solutions/ProcedurePricingPage';
import TeleSpecialistPage from '../pages/solutions/TeleSpecialistPage';
import TeleConsultationPage from '../pages/TeleConsultationPage';
import PharmaComparisonPage from '../pages/solutions/PharmaComparisonPage';
import BloodBankPage from '../pages/solutions/BloodBankPage';
import AmbulanceServicesPage from '../pages/solutions/AmbulanceServicesPage';
import AmbulanceProviderDashboard from '../pages/ambulance/AmbulanceProviderDashboard';

import { RequireAuth } from '../components/auth/RequireAuth';
import { useAuth } from '../context/AuthContext';
import { SushriqAssistant } from '../components/assistant/SushriqAssistant';
import { PreloaderProvider } from '../components/layout/Preloader';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, hash]);

  return null;
}

export default function AppRoutes() {
  const { user, status } = useAuth();

  return (
    <PreloaderProvider>
      <ScrollToTop />
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#FAF9F7]"
      >
        <div
          className="absolute -top-24 -left-24 w-[60vw] h-[60vw] max-w-[780px] max-h-[780px] rounded-full opacity-[0.18] blur-[72px]"
          style={{
            background: 'radial-gradient(circle at 35% 35%, #FF5C00 0%, #FF944D 38%, rgba(255, 92, 0, 0) 72%)',
            animation: 'ambientFloatA 14s ease-in-out infinite alternate',
            willChange: 'transform',
          }}
        />
        <div
          className="absolute top-[22%] right-[-12%] w-[54vw] h-[54vw] max-w-[720px] max-h-[720px] rounded-full opacity-[0.15] blur-[76px]"
          style={{
            background: 'radial-gradient(circle at 60% 40%, #FF7A29 0%, #FFB88C 42%, rgba(255, 122, 41, 0) 72%)',
            animation: 'ambientFloatB 18s ease-in-out infinite alternate',
            willChange: 'transform',
          }}
        />
        <div
          className="absolute -bottom-28 left-[18%] w-[56vw] h-[56vw] max-w-[740px] max-h-[740px] rounded-full opacity-[0.11] blur-[80px]"
          style={{
            background: 'radial-gradient(circle at 50% 50%, #3B82F6 0%, #93C5FD 40%, rgba(59, 130, 246, 0) 72%)',
            animation: 'ambientFloatA 21s ease-in-out infinite alternate-reverse',
            willChange: 'transform',
          }}
        />
      </div>
      <div className="relative z-10 min-h-screen">
      <Routes>
      {/* Public Pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Solutions Directory */}
      <Route
        path="/pricing-transparency"
        element={
          <RequireAuth allowedRoles={['patient']} allowAnonymous>
            <ProcedurePricingPage />
          </RequireAuth>
        }
      />
      <Route path="/pricing" element={<Navigate to="/pricing-transparency" replace />} />

      <Route
        path="/live-consulting"
        element={
          <RequireAuth allowedRoles={['patient']} allowAnonymous>
            <TeleSpecialistPage />
          </RequireAuth>
        }
      />
      <Route path="/live-consultinng" element={<Navigate to="/live-consulting" replace />} />
      <Route path="/tele-specialists" element={<Navigate to="/live-consulting" replace />} />
      <Route path="/telemedicine" element={<Navigate to="/live-consulting" replace />} />

      <Route
        path="/pharmacy-comparison"
        element={
          <RequireAuth allowedRoles={['patient']} allowAnonymous>
            <PharmaComparisonPage />
          </RequireAuth>
        }
      />
      <Route path="/pharmacy" element={<Navigate to="/pharmacy-comparison" replace />} />

      <Route
        path="/blood-bank"
        element={
          <RequireAuth allowedRoles={['patient', 'doctor', 'receptionist', 'hospital_admin', 'ambulance_provider']} allowAnonymous>
            <BloodBankPage />
          </RequireAuth>
        }
      />

      <Route
        path="/ambulance-services"
        element={
          <RequireAuth allowedRoles={['patient', 'doctor', 'receptionist', 'hospital_admin', 'ambulance_provider']} allowAnonymous>
            <AmbulanceServicesPage />
          </RequireAuth>
        }
      />
      <Route path="/ambulance" element={<Navigate to="/ambulance-services" replace />} />

      <Route
        path="/ambulance-provider"
        element={
          <RequireAuth allowedRoles={['ambulance_provider']}>
            <AmbulanceProviderDashboard />
          </RequireAuth>
        }
      />

      <Route path="/403" element={<ForbiddenPage />} />

      {/* Main Admin Route */}
      <Route
        path="/admin/main"
        element={
          <RequireAuth allowedRoles={['main_admin', 'admin']}>
            <MainAdminDashboard />
          </RequireAuth>
        }
      />

      {/* Hospital Admin Route */}
      <Route
        path="/admin/hospital"
        element={
          <RequireAuth allowedRoles={['hospital_admin', 'admin']}>
            <HospitalAdminDashboard />
          </RequireAuth>
        }
      />

      {/* Admin Landing / Dispatcher */}
      <Route
        path="/admin"
        element={
          <RequireAuth allowedRoles={['main_admin', 'hospital_admin', 'admin']}>
            <AdminDashboard />
          </RequireAuth>
        }
      />

      {/* Staff Routes */}
      <Route
        path="/reception"
        element={
          <RequireAuth allowedRoles={['receptionist']}>
            <ReceptionDashboard />
          </RequireAuth>
        }
      />

      <Route
        path="/doctor"
        element={
          <RequireAuth allowedRoles={['doctor']}>
            <DoctorDashboard />
          </RequireAuth>
        }
      />

      <Route
        path="/doctor/patient/:opNumber"
        element={
          <RequireAuth allowedRoles={['doctor']}>
            <DoctorPatientDetail />
          </RequireAuth>
        }
      />

      {/* Patient Route */}
      <Route
        path="/patient"
        element={
          <RequireAuth allowedRoles={['patient']}>
            <PatientDashboard />
          </RequireAuth>
        }
      />

      {/* Full-Screen Tele-Consultation Room (New Tab) */}
      <Route
        path="/teleconsult/:consultationId"
        element={
          <RequireAuth allowedRoles={['patient', 'doctor']}>
            <TeleConsultationPage />
          </RequireAuth>
        }
      />

      {/* Common Profile Route */}
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />

      {/* Catch-all */}
      <Route
        path="*"
        element={
          status === 'loading' ? (
            <div className="min-h-screen bg-canvas flex flex-col items-center justify-center font-sans">
              <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
          ) : status === 'authenticated' && user ? (
            <Navigate
              to={
                {
                  main_admin: '/admin/main',
                  hospital_admin: '/admin/hospital',
                  admin: '/admin/main',
                  doctor: '/doctor',
                  receptionist: '/reception',
                  patient: '/patient',
                }[user.role] || '/'
              }
              replace
            />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
    </Routes>
      </div>
    <SushriqAssistant />
    </PreloaderProvider>
  );
}
