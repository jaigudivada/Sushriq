import React from 'react';
import { Link } from 'react-router-dom';

export const AppFooter: React.FC = () => {
  return (
    <footer className="py-10 border-t border-[#E8ECF3] text-[13px] text-[#94A3B8]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-gradient-to-tr from-[#0E9F8E] via-[#2563EB] to-[#5B3FD0] flex items-center justify-center text-white text-[10px] font-semibold">
            S
          </div>
          <span className="font-medium text-[#0F172A]">Sushriq</span>
          <span>— Longitudinal medical intelligence and access management.</span>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[#475569]">
          <Link to="/pricing-transparency" className="hover:text-[#0F172A] no-underline">
            Procedure pricing
          </Link>
          <Link to="/tele-specialists" className="hover:text-[#0F172A] no-underline">
            Tele-specialists
          </Link>
          <Link to="/emergency-passport" className="hover:text-[#0F172A] no-underline">
            Emergency passport
          </Link>
          <Link to="/pharmacy-comparison" className="hover:text-[#0F172A] no-underline">
            Medicine prices
          </Link>
        </div>
      </div>
    </footer>
  );
};
