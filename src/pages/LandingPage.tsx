import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AppHeader } from '../components/layout/AppHeader';
import { HeroSection } from '../components/landing/HeroSection';
import { SolutionsPillarsSection } from '../components/landing/SolutionsPillarsSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { AppFooter } from '../components/layout/AppFooter';
import { HomeHeroAnimated } from '../components/ui/HomeHeroAnimated';
import { useAuth } from '../context/AuthContext';

gsap.registerPlugin(ScrollTrigger);

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgColRef = useRef<HTMLDivElement>(null);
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
      const blocks = gsap.utils.toArray<HTMLElement>('.home-glide-from-svg');
      blocks.forEach((block) => {
        gsap.fromTo(
          block,
          { x: 110, y: 64, scale: 0.96, opacity: 0 },
          {
            x: 0,
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.85,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: block,
              start: 'top 90%',
              end: 'top 48%',
              scrub: 0.65,
            },
          }
        );
      });

      if (svgColRef.current) {
        gsap.to(svgColRef.current, {
          y: -18,
          scale: 0.95,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        });
      }
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="min-h-screen bg-transparent text-[#0F172A] flex flex-col antialiased animate-page-enter">
      <AppHeader />
      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 overflow-x-clip">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left column: Hero copy + Solutions & How It Works gliding in from below the SVG on scroll */}
          <div className="lg:col-span-7 space-y-6">
            <HeroSection hideDesktopVisual />
            <div className="home-glide-from-svg">
              <SolutionsPillarsSection compactContainer />
            </div>
            <div className="home-glide-from-svg">
              <HowItWorksSection compactContainer />
            </div>
          </div>

          {/* Right sticky column: Animated Hero SVG */}
          <div className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-24 flex-col items-center justify-center py-6">
            <div ref={svgColRef} className="w-full max-w-[460px]">
              <HomeHeroAnimated className="w-full h-auto drop-shadow-sm" />
            </div>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
