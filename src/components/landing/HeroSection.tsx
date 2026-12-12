import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HomeHeroAnimated } from '../ui/HomeHeroAnimated';

interface HeroSectionProps {
  hideDesktopVisual?: boolean;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ hideDesktopVisual = false }) => {
  const { t } = useTranslation();

  return (
    <section className="pt-10 pb-12 sm:pt-14 sm:pb-16">
      <div className={hideDesktopVisual ? 'space-y-6 text-center lg:text-left' : 'max-w-[1180px] mx-auto px-4 sm:px-6'}>
        <div className={hideDesktopVisual ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center'}>
          {/* Headline, copy, CTAs, and trust line */}
          <div className={`${hideDesktopVisual ? '' : 'lg:col-span-6'} space-y-6 text-center lg:text-left`}>
            <h1 className="text-3xl sm:text-[42px] sm:leading-[50px] font-semibold text-[#0F172A] -tracking-[0.015em]">
              {t('hero.title')}
            </h1>

            <p className="text-[15px] sm:text-[16px] leading-6 text-[#1E293B] max-w-[54ch] mx-auto lg:mx-0">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[14px] font-semibold shadow-xs transition-colors no-underline cursor-pointer whitespace-nowrap"
              >
                {t('hero.signInCta')}
              </Link>
              <a
                href="#solutions"
                className="inline-flex items-center justify-center h-10 px-6 rounded-full border border-[#CBD5E1] bg-white/70 backdrop-blur-sm hover:bg-white hover:border-[#94A3B8] text-[#0F172A] text-[14px] font-medium transition-colors no-underline cursor-pointer whitespace-nowrap"
              >
                {t('hero.exploreCta')}
              </a>
            </div>

            <p className="text-[13px] text-[#334155] pt-2">
              {t('hero.trustLine')}
            </p>
          </div>

          {/* Mobile/tablet SVG visual (desktop visual is rendered sticky in LandingPage) */}
          <div className={`${hideDesktopVisual ? 'lg:hidden' : 'lg:col-span-6'} flex items-center justify-center pt-4 lg:pt-0`}>
            <div className="w-full max-w-[480px]">
              <HomeHeroAnimated className="w-full h-auto drop-shadow-sm" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
