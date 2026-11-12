import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AppHeader } from '../components/layout/AppHeader';
import { AppFooter } from '../components/layout/AppFooter';
import { LoginPanel } from '../components/landing/LoginPanel';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (status === 'authenticated' && user?.role) {
      const from = (location.state as any)?.from?.pathname;
      const roleHomeMap: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        admin: '/admin/main',
      };
      const target = from && from !== '/login' && from !== '/' ? from : roleHomeMap[user.role] || '/';
      navigate(target, { replace: true });
    }
  }, [status, user, navigate, location]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col antialiased animate-page-enter">
      <AppHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-[400px] space-y-6 text-center">
          {/* Logo & Title */}
          <div className="space-y-1.5">
            <Link to="/" className="inline-flex items-center gap-2 no-underline">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0E9F8E] via-[#2563EB] to-[#5B3FD0] flex items-center justify-center text-white text-xs font-semibold">
                S
              </div>
              <span className="font-semibold text-17 text-ink tracking-tight">
                Sushriq
              </span>
            </Link>
            <h1 className="text-24 font-semibold text-ink">
              Sign in
            </h1>
            <p className="text-14 text-muted">
              Select your role to access your account.
            </p>
          </div>

          {/* Form wrapper */}
          <div className="border border-border rounded-xl p-6 bg-canvas text-left">
            <LoginPanel />
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
