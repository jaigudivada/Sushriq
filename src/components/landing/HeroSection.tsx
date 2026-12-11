import React from 'react';
import { Link } from 'react-router-dom';
import { HomeHeroAnimated } from '../ui/HomeHeroAnimated';

export const HeroSection: React.FC = () => {
  return (
    <section className="pt-10 pb-14 sm:pt-14 sm:pb-20">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left: Headline, copy, CTAs, and trust line */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <h1 className="text-3xl sm:text-[42px] sm:leading-[50px] font-semibold text-[#0F172A] -tracking-[0.015em]">
              Medical records and hospital access management
            </h1>

            <p className="text-[15px] sm:text-[16px] leading-6 text-[#475569] max-w-[54ch] mx-auto lg:mx-0">
              A single verification system for patient check-in, prescription history, and staff desk routing across departments.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[14px] font-semibold shadow-xs transition-colors no-underline cursor-pointer"
              >
                Sign in
              </Link>
              <a
                href="#solutions"
                className="inline-flex items-center justify-center h-10 px-6 rounded-full border border-[#CBD5E1] bg-white/70 backdrop-blur-sm hover:bg-white hover:border-[#94A3B8] text-[#0F172A] text-[14px] font-medium transition-colors no-underline cursor-pointer"
              >
                Explore solutions
              </a>
            </div>

            <p className="text-[13px] text-[#94A3B8] pt-2">
              Phone OTP verification &middot; Hospital roster access &middot; OPD queue integration
            </p>
          </div>

          {/* Right: Animated Bot & Connected Features SVG */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="w-full max-w-[540px]">
              <HomeHeroAnimated className="w-full h-auto drop-shadow-sm" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
