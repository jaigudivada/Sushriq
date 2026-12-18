import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { HomeHeroAnimated } from '../ui/HomeHeroAnimated';

interface HeroSectionProps {
  hideDesktopVisual?: boolean;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ hideDesktopVisual = false }) => {
  const { t } = useTranslation();

  return (
    <section className="pt-8 pb-10 sm:pt-14 sm:pb-16">
      <div className={hideDesktopVisual ? 'space-y-6 text-center lg:text-left' : 'max-w-[1220px] mx-auto px-4 sm:px-6'}>
        <div className={hideDesktopVisual ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center'}>
          {/* Left: Clean Headline, Readable Copy, Single Primary CTA + Secondary Outline */}
          <div className={`${hideDesktopVisual ? '' : 'lg:col-span-6'} space-y-6 text-center lg:text-left`}>
            <h1 className="text-[30px] sm:text-[42px] sm:leading-[50px] font-bold text-[#0F172A] tracking-tight">
              {t('hero.title')}
            </h1>

            <p className="text-[16px] sm:text-[17px] leading-[1.65] text-[#334155] max-w-[50ch] mx-auto lg:mx-0">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[14px] font-semibold no-underline transition-colors"
              >
                <span>{t('hero.signInCta')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#solutions"
                className="inline-flex items-center justify-center h-11 px-6 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[14px] font-medium no-underline transition-colors"
              >
                {t('hero.exploreCta')}
              </a>
            </div>

            <p className="text-[13px] text-[#64748B] pt-1">
              {t('hero.trustLine')}
            </p>
          </div>

          {/* Right: Clean Clock-Revolving Ecosystem SVG */}
          <div className={`${hideDesktopVisual ? 'lg:hidden' : 'lg:col-span-6'} flex items-center justify-center pt-2 sm:pt-4 lg:pt-0`}>
            <div className="w-full max-w-[340px] sm:max-w-[460px] md:max-w-[500px] lg:max-w-[min(560px,64vh)] xl:max-w-[min(580px,66vh)]">
              <HomeHeroAnimated className="w-full h-auto block drop-shadow-sm" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
