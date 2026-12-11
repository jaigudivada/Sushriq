import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/layout/AppHeader';
import { HeroSection } from '../components/landing/HeroSection';
import { SolutionsPillarsSection } from '../components/landing/SolutionsPillarsSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { AppFooter } from '../components/layout/AppFooter';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { role, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && isAuthenticated && role) {
      const routeMap: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        admin: '/admin/main',
      };
      if (routeMap[role]) {
        navigate(routeMap[role], { replace: true });
      }
    }
  }, [isAuthenticated, role, isLoading, navigate]);

  return (
    <div ref={containerRef} className="min-h-screen bg-transparent text-[#0F172A] flex flex-col antialiased animate-page-enter">
      <AppHeader />
      <main className="flex-1">
        <HeroSection />
        <SolutionsPillarsSection />
        <HowItWorksSection />
      </main>
      <AppFooter />
    </div>
  );
}
