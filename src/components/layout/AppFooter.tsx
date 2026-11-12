import React from 'react';
import { Link } from 'react-router-dom';

export const AppFooter: React.FC = () => {
  return (
    <footer className="py-8 border-t border-[#E5E7EB] text-[13px] text-[#94A3B8] bg-white">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {/* Solid orange emblem - NO GRADIENT */}
            <div className="w-6 h-6 rounded bg-[#FF5C00] flex items-center justify-center text-white text-[11px] font-bold">
              S
            </div>
            <span className="font-semibold text-[#0A0A0C]">Sushriq</span>
            <span className="text-[#64748B]">— Unified Healthcare Operating System & Offline-First Tele-Clinic.</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[#64748B]">
            <Link to="/pricing-transparency" className="hover:text-[#0A0A0C] no-underline">
              Procedure pricing
            </Link>
            <Link to="/tele-specialists" className="hover:text-[#0A0A0C] no-underline">
              Tele-specialists
            </Link>
            <Link to="/emergency-passport" className="hover:text-[#0A0A0C] no-underline">
              Emergency passport
            </Link>
            <Link to="/pharmacy-comparison" className="hover:text-[#0A0A0C] no-underline">
              Medicine prices
            </Link>
          </div>
        </div>

        {/* Team Yodha & JAI VERSE credit line */}
        <div className="pt-4 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-start sm:items-center justify-between text-[12px] text-[#64748B] gap-2">
          <div>
            Built with pride by <span className="font-bold text-[#0A0A0C]">Team Yodha</span> &bull; Powered by{' '}
            <a
              href="https://www.instagram.com/_jai_verse"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#FF5C00] hover:text-[#E04F00] underline underline-offset-2 transition-colors inline-flex items-center"
            >
              JAI VERSE
            </a>
          </div>
          <div>
            &copy; 2026 Sushriq Healthcare &bull; All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
};
