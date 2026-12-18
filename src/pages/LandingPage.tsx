import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AppHeader } from '../components/layout/AppHeader';
import { HeroSection } from '../components/landing/HeroSection';
import { SpecialistsShowcaseSection } from '../components/landing/SpecialistsShowcaseSection';
import { SolutionsPillarsSection } from '../components/landing/SolutionsPillarsSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { AppFooter } from '../components/layout/AppFooter';
import { useAuth } from '../context/AuthContext';

gsap.registerPlugin(ScrollTrigger);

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
        ambulance_provider: '/ambulance-provider',
        admin: '/admin/main',
      };
      if (routeMap[role]) {
        navigate(routeMap[role], { replace: true });
      }
    }
  }, [isAuthenticated, role, isLoading, navigate]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const blocks = gsap.utils.toArray<HTMLElement>('.home-reveal-section');
      blocks.forEach((block) => {
        gsap.fromTo(
          block,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: block,
              start: 'top 86%',
              toggleActions: 'play none none none',
            },
          }
        );
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="min-h-screen bg-transparent text-[#0F172A] flex flex-col antialiased animate-page-enter">
      <AppHeader />
      <main className="flex-1 w-full">
        <HeroSection />
        <div className="home-reveal-section pt-6">
          <SpecialistsShowcaseSection />
        </div>
        <div className="home-reveal-section">
          <SolutionsPillarsSection />
        </div>
        <div className="home-reveal-section">
          <HowItWorksSection />
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
