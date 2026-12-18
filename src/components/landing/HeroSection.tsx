import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HomeHeroAnimated } from '../ui/HomeHeroAnimated';
import SpecularButton from '../ui/SpecularButton';

interface HeroSectionProps {
  hideDesktopVisual?: boolean;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ hideDesktopVisual = false }) => {
  const { t } = useTranslation();

  return (
    <section className="pt-6 pb-8 sm:pt-14 sm:pb-16">
      <div className={hideDesktopVisual ? 'space-y-6 text-center lg:text-left' : 'max-w-[1220px] mx-auto px-4 sm:px-6'}>
        <div className={hideDesktopVisual ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center'}>
          {/* Headline, copy, CTAs, and trust line */}
          <div className={`${hideDesktopVisual ? '' : 'lg:col-span-6'} space-y-6 text-center lg:text-left`}>
            <h1 className="text-3xl sm:text-[42px] sm:leading-[50px] font-semibold text-[#0F172A] -tracking-[0.015em]">
              {t('hero.title')}
            </h1>

            <p className="text-[15px] sm:text-[16px] leading-6 text-[#1E293B] max-w-[54ch] mx-auto lg:mx-0">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
              <Link to="/login" className="no-underline">
                <SpecularButton
                  size="md"
                  radius={9999}
                  tint="#FF5C00"
                  tintOpacity={0.94}
                  textColor="#FFFFFF"
                  lineColor="#FFD6BE"
                  baseColor="#E04F00"
                  className="h-10 px-6 text-[14px] font-semibold"
                >
                  {t('hero.signInCta')}
                </SpecularButton>
              </Link>
              <a href="#solutions" className="no-underline">
                <SpecularButton
                  size="md"
                  radius={9999}
                  tint="#FFFFFF"
                  tintOpacity={0.78}
                  blur={8}
                  textColor="#0F172A"
                  lineColor="#FF5C00"
                  baseColor="#CBD5E1"
                  idleIntensity={0.25}
                  glow={0.55}
                  className="h-10 px-6 text-[14px] font-medium"
                >
                  {t('hero.exploreCta')}
                </SpecularButton>
              </a>
            </div>

            <p className="text-[13px] text-[#334155] pt-2">
              {t('hero.trustLine')}
            </p>
          </div>

          {/* Mobile/tablet/desktop SVG visual */}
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
