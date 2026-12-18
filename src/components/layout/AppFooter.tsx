import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';

export const AppFooter: React.FC = () => {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  const role = isAuthenticated && user ? user.role : null;

  const footerLinks = (() => {
    if (role === 'doctor') {
      return [
        { to: '/doctor', label: t('nav.doctorDesk') },
        { to: '/blood-bank', label: t('nav.bloodBank') },
        { to: '/ambulance-services', label: t('nav.ambulance') },
        { to: '/profile', label: t('nav.myProfile') },
      ];
    }
    if (role === 'receptionist') {
      return [
        { to: '/reception', label: t('nav.receptionDesk') },
        { to: '/blood-bank', label: t('nav.bloodBank') },
        { to: '/ambulance-services', label: t('nav.ambulance') },
        { to: '/profile', label: t('nav.myProfile') },
      ];
    }
    if (role === 'hospital_admin') {
      return [
        { to: '/admin/hospital', label: t('nav.hospitalAdmin') },
        { to: '/blood-bank', label: t('nav.bloodBank') },
        { to: '/ambulance-services', label: t('nav.ambulance') },
        { to: '/profile', label: t('nav.myProfile') },
      ];
    }
    if (role === 'ambulance_provider') {
      return [
        { to: '/ambulance-provider', label: t('nav.fleetDesk') },
        { to: '/blood-bank', label: t('nav.bloodBank') },
        { to: '/ambulance-services', label: t('nav.ambulance') },
        { to: '/profile', label: t('nav.myProfile') },
      ];
    }
    if (role === 'main_admin' || role === 'admin') {
      return [
        { to: '/admin/main', label: t('nav.systemAdmin') },
        { to: '/profile', label: t('nav.myProfile') },
      ];
    }
    if (role === 'patient') {
      return [
        { to: '/patient', label: t('nav.myPassport') },
        { to: '/pricing-transparency', label: t('nav.procedurePricing') },
        { to: '/live-consulting', label: t('nav.liveConsulting') },
        { to: '/pharmacy-comparison', label: t('nav.medicinePrices') },
        { to: '/blood-bank', label: t('nav.bloodBank') },
        { to: '/ambulance-services', label: t('nav.ambulance') },
      ];
    }
    return [
      { to: '/pricing-transparency', label: t('nav.procedurePricing') },
      { to: '/live-consulting', label: t('nav.liveConsulting') },
      { to: '/pharmacy-comparison', label: t('nav.medicinePrices') },
      { to: '/blood-bank', label: t('nav.bloodBank') },
      { to: '/ambulance-services', label: t('nav.ambulance') },
    ];
  })();

  return (
    <footer className="pt-8 pb-20 sm:pb-16 border-t border-[#E5E7EB] text-[13px] text-[#334155] bg-white">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/Sushriq Logo svg.svg"
              alt="Sushriq"
              className="h-7 w-auto object-contain shrink-0"
            />
            <span className="sr-only">Sushriq</span>
            <span className="text-[#334155]">{t('footer.tagline')}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-[#1E293B]">
            {footerLinks.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-[#0A0A0C] no-underline">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Team Yodha & JAI VERSE credit line */}
        <div className="pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-start sm:items-center justify-between text-[12px] text-[#334155] gap-2">
          <div>
            {t('footer.builtBy')} <span className="font-semibold text-[#0F172A]">Team Yodha</span> &bull; {t('footer.poweredBy')}{' '}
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
            {t('footer.copyright', { year: 2026 })}
          </div>
        </div>
      </div>
    </footer>
  );
};
