import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppHeader } from '../components/layout/AppHeader';
import { HeroSection } from '../components/landing/HeroSection';
import { SolutionsPillarsSection } from '../components/landing/SolutionsPillarsSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { AppFooter } from '../components/layout/AppFooter';
import { HomeHeroAnimated } from '../components/ui/HomeHeroAnimated';
import FolderFloat from '../components/ui/FolderFloat';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { role, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    if (!isLoading && isAuthenticated && role) {
      const routeMap: Record<string, string> = {
        patient: '/patient',
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        ambulance_provider: '/ambulance-provider',
        admin: '/admin/main',
      };
      if (routeMap[role]) {
        navigate(routeMap[role], { replace: true });
      }
    }
  }, [isAuthenticated, role, isLoading, navigate]);

  const quickLinks = [
    { label: t('nav.procedurePricing'), value: '/pricing-transparency' },
    { label: t('nav.liveConsulting'), value: '/live-consulting' },
    { label: t('nav.medicinePrices'), value: '/pharmacy-comparison' },
    { label: t('nav.bloodBank'), value: '/blood-bank' },
    { label: t('nav.ambulance'), value: '/ambulance-services' },
  ];

  return (
    <div ref={containerRef} className="min-h-screen bg-transparent text-[#0F172A] flex flex-col antialiased animate-page-enter">
      <AppHeader />
      <main className="flex-1 max-w-[1220px] w-full mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-start">
          {/* Left scrolling column: Hero copy + Solutions + How It Works */}
          <div className="lg:col-span-6 space-y-4">
            <HeroSection hideDesktopVisual />
            <SolutionsPillarsSection compactContainer />
            <HowItWorksSection compactContainer />
          </div>

          {/* Right sticky column: Animated Hero SVG (with clickable feature hyperlinks) follows scroll */}
          <div className="hidden lg:flex lg:col-span-6 lg:sticky lg:top-24 flex-col items-center justify-center py-8 space-y-6">
            <div className="w-full max-w-[540px]">
              <HomeHeroAnimated className="w-full h-auto drop-shadow-sm" />
            </div>
            <div className="pt-2">
              <FolderFloat
                items={quickLinks}
                label={t('hero.exploreCta')}
                sublabel={`${quickLinks.length}`}
                trigger="hover"
                closeOnSelect
                physics
                drift={0.5}
                onSelect={(route) => navigate(route)}
                folderColor="#0A0A0C"
                frontColor="#1E293B"
                paperColor="#FFF4ED"
                itemColor="#FFFFFF"
                itemTextColor="#0A0A0C"
                labelColor="#FFFFFF"
                width={156}
                height={102}
                radius={14}
                spread={185}
                lift={22}
                tilt={6}
              />
            </div>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
