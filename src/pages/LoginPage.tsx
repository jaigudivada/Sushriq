import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/layout/AppHeader';
import { AppFooter } from '../components/layout/AppFooter';
import { LoginPanel } from '../components/landing/LoginPanel';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isRegisterMode = searchParams.get('mode') === 'register';

  useEffect(() => {
    if (status === 'authenticated' && user?.role && !isRegisterMode && user.name !== 'Demo Patient') {
      const from = (location.state as any)?.from?.pathname as string | undefined;
      const roleHomeMap: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        ambulance_provider: '/ambulance-provider',
        admin: '/admin/main',
      };
      const roleHome = roleHomeMap[user.role] || '/';
      const roleAllowedSharedPaths: Record<string, string[]> = {
        patient: ['/profile', '/pricing-transparency', '/tele-specialists', '/pharmacy-comparison', '/blood-bank', '/ambulance-services'],
        doctor: ['/profile', '/blood-bank', '/ambulance-services'],
        receptionist: ['/profile', '/blood-bank', '/ambulance-services'],
        hospital_admin: ['/profile', '/blood-bank', '/ambulance-services'],
        ambulance_provider: ['/profile', '/blood-bank', '/ambulance-services'],
        main_admin: ['/profile'],
        admin: ['/profile'],
      };
      const allowedForRole = roleAllowedSharedPaths[user.role] || ['/profile'];
      const isFromAllowedForRole =
        from &&
        from !== '/login' &&
        from !== '/' &&
        (from.startsWith(roleHome) || allowedForRole.some((p) => from.startsWith(p)));

      navigate(isFromAllowedForRole ? from : roleHome, { replace: true });
    }
  }, [status, user, navigate, location]);

  return (
    <div className="min-h-screen bg-white flex flex-col antialiased">
      <AppHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[480px] space-y-5 text-center">
          {/* Logo & Title - NO GRADIENTS */}
          <div className="space-y-1">
            <Link to="/" className="inline-flex items-center gap-2 no-underline">
              <div className="w-8 h-8 rounded-lg bg-[#FF5C00] flex items-center justify-center text-white text-sm font-bold shadow-xs">
                S
              </div>
              <span className="font-bold text-[18px] text-[#0A0A0C] tracking-tight">
                SUSH<span className="text-[#FF5C00]">RIQ</span>
              </span>
            </Link>
            <h1 className="text-[22px] font-bold text-[#0A0A0C]">
              Sign in to Sushriq
            </h1>
            <p className="text-[13px] text-[#64748B]">
              Select your role or click instant demo access below.
            </p>
          </div>

          {/* Form wrapper - NO OVERLAYS */}
          <div className="border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 bg-white text-left shadow-xs">
            <LoginPanel />
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
