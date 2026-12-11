import React from 'react';
import { Link } from 'react-router-dom';

export const HeroSection: React.FC = () => {
  return (
    <section className="pt-20 pb-16 sm:pt-28 sm:pb-24 text-center">
      <div className="max-w-[760px] mx-auto px-4 space-y-6">
        
        {/* Title: max 40px semibold, sentence case, no gradient words */}
        <h1 className="text-3xl sm:text-[40px] sm:leading-[48px] font-semibold text-[#0F172A] -tracking-[0.01em]">
          Medical records and hospital access management
        </h1>

        {/* Subtitle: 15px body, max 60ch */}
        <p className="text-[15px] sm:text-[16px] leading-6 text-[#475569] max-w-[60ch] mx-auto">
          A single verification system for patient check-in, prescription history, and staff desk routing across departments.
        </p>

        {/* Action row: one primary CTA + one outline secondary CTA */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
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

        {/* Trust points as a single muted line separated by dots */}
        <p className="text-[13px] text-[#94A3B8] pt-4">
          Phone OTP verification &middot; Hospital roster access &middot; OPD queue integration
        </p>

      </div>
    </section>
  );
};
