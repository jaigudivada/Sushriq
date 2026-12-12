import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppHeader } from '../components/layout/AppHeader';
import { AppFooter } from '../components/layout/AppFooter';
import { LoginPanel } from '../components/landing/LoginPanel';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { t } = useTranslation();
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
        patient: ['/profile', '/pricing-transparency', '/live-consulting', '/pharmacy-comparison', '/blood-bank', '/ambulance-services'],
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
    <div className="min-h-screen bg-transparent flex flex-col antialiased">
      <AppHeader />

      <main className="flex-1 w-full flex items-center justify-center px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="w-full max-w-[980px] space-y-7 text-center">
          <div className="space-y-2 pt-2">
            <Link to="/" className="inline-flex items-center justify-center no-underline mb-1">
              <img
                src="/Sushriq Logo svg.svg"
                alt="Sushriq"
                className="h-9 w-auto object-contain"
              />
            </Link>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0A0A0C]">
              {t('login.title')}
            </h1>
            <p className="text-[14px] text-[#1E293B] max-w-[460px] mx-auto">
              {t('login.subtitle')}
            </p>
          </div>

          <LoginPanel />
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
