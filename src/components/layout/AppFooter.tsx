import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import GlassSurface from '../ui/GlassSurface';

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
    <footer className="py-6 px-4 sm:px-6 text-[13px] text-[#94A3B8] bg-transparent">
      <div className="max-w-[1180px] mx-auto">
        <GlassSurface
          width="100%"
          height="auto"
          borderRadius={20}
          distortionScale={-140}
          displace={0.4}
          backgroundOpacity={0.65}
          brightness={55}
          opacity={0.92}
        >
          <div className="w-full px-4 sm:px-6 py-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/Sushriq Logo svg.svg"
                  alt="Sushriq"
                  className="h-7 w-auto object-contain shrink-0"
                />
                <span className="text-[#64748B]">— Patient Health Passport &amp; Hospital Access Control.</span>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-[#64748B]">
                {footerLinks.map((item) => (
                  <Link key={item.to} to={item.to} className="hover:text-[#0A0A0C] no-underline">
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Team Yodha & JAI VERSE credit line */}
            <div className="pt-4 border-t border-[#E5E7EB]/70 flex flex-col sm:flex-row items-start sm:items-center justify-between text-[12px] text-[#64748B] gap-2">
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
        </GlassSurface>
      </div>
    </footer>
  );
};
