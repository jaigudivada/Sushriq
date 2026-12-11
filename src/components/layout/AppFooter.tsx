import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const AppFooter: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const role = isAuthenticated && user ? user.role : null;

  const footerLinks = (() => {
    if (role === 'doctor') {
      return [
        { to: '/doctor', label: 'Doctor desk' },
        { to: '/blood-bank', label: 'Blood bank' },
        { to: '/ambulance-services', label: 'Ambulance' },
        { to: '/profile', label: 'My profile' },
      ];
    }
    if (role === 'receptionist') {
      return [
        { to: '/reception', label: 'Reception desk' },
        { to: '/blood-bank', label: 'Blood bank' },
        { to: '/ambulance-services', label: 'Ambulance' },
        { to: '/profile', label: 'My profile' },
      ];
    }
    if (role === 'hospital_admin') {
      return [
        { to: '/admin/hospital', label: 'Hospital admin' },
        { to: '/blood-bank', label: 'Blood bank' },
        { to: '/ambulance-services', label: 'Ambulance' },
        { to: '/profile', label: 'My profile' },
      ];
    }
    if (role === 'ambulance_provider') {
      return [
        { to: '/ambulance-provider', label: 'Fleet desk' },
        { to: '/blood-bank', label: 'Blood bank' },
        { to: '/ambulance-services', label: 'Ambulance' },
        { to: '/profile', label: 'My profile' },
      ];
    }
    if (role === 'main_admin' || role === 'admin') {
      return [
        { to: '/admin/main', label: 'System admin' },
        { to: '/profile', label: 'My profile' },
      ];
    }
    if (role === 'patient') {
      return [
        { to: '/patient', label: 'My passport' },
        { to: '/pricing-transparency', label: 'Procedure pricing' },
        { to: '/tele-specialists', label: 'Tele-specialists' },
        { to: '/pharmacy-comparison', label: 'Medicine prices' },
        { to: '/blood-bank', label: 'Blood bank' },
        { to: '/ambulance-services', label: 'Ambulance' },
      ];
    }
    return [
      { to: '/pricing-transparency', label: 'Procedure pricing' },
      { to: '/tele-specialists', label: 'Tele-specialists' },
      { to: '/pharmacy-comparison', label: 'Medicine prices' },
      { to: '/blood-bank', label: 'Blood bank' },
      { to: '/ambulance-services', label: 'Ambulance' },
    ];
  })();

  return (
    <footer className="mt-16 sm:mt-24 py-10 border-t border-[#E5E7EB] text-[13px] text-[#94A3B8] bg-white/90 backdrop-blur-sm">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-6 h-6 rounded bg-[#FF5C00] flex items-center justify-center text-white text-[11px] font-bold shrink-0">
              S
            </div>
            <span className="font-semibold text-[#0A0A0C]">Sushriq</span>
            <span className="text-[#64748B]">— Patient Health Passport &amp; Hospital Access Control.</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-[#475569]">
            {footerLinks.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-[#0A0A0C] transition-colors no-underline">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Team Yodha & JAI VERSE credit line */}
        <div className="pt-5 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-start sm:items-center justify-between text-[12px] text-[#64748B] gap-2">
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
