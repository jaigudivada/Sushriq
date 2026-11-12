import React from 'react';
import { Link } from 'react-router-dom';

export const AppFooter: React.FC = () => {
  return (
    <footer className="py-8 border-t border-[#E5E7EB] text-[13px] text-[#94A3B8] bg-white">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
    </footer>
  );
};
