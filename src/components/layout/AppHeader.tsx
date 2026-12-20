import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { ArrowRight, Menu, X, HelpCircle } from 'lucide-react';
import { SushriqLogoAnimated } from '../ui/SushriqLogoAnimated';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { ReadPageButton } from '../ui/ReadPageButton';
import { HeaderToolsMenu } from '../ui/HeaderToolsMenu';
import { openOnboardingTour } from '../onboarding/OnboardingModal';

export interface AppHeaderProps {
  roleName?: string;
}

export const AppHeader: React.FC<AppHeaderProps> = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const isLogin = location.pathname === '/login';
  const isHome = location.pathname === '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const role = isAuthenticated && user ? user.role : null;

  const navLinks = (() => {
    if (role === 'doctor') {
      return [
        { to: '/doctor', label: t('nav.doctorDesk'), active: location.pathname.startsWith('/doctor') },
        { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: t('nav.myProfile'), active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'receptionist') {
      return [
        { to: '/reception', label: t('nav.receptionDesk'), active: location.pathname.startsWith('/reception') },
        { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: t('nav.myProfile'), active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'hospital_admin') {
      return [
        { to: '/admin/hospital', label: t('nav.hospitalAdmin'), active: location.pathname.startsWith('/admin/hospital') },
        { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: t('nav.myProfile'), active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'ambulance_provider') {
      return [
        { to: '/ambulance-provider', label: t('nav.fleetDesk'), active: location.pathname.startsWith('/ambulance-provider') },
        { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname === '/ambulance-services' },
        { to: '/profile', label: t('nav.myProfile'), active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'main_admin' || role === 'admin') {
      return [
        { to: '/admin/main', label: t('nav.systemAdmin'), active: location.pathname.startsWith('/admin/main') },
        { to: '/profile', label: t('nav.myProfile'), active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'patient') {
      return [
        { to: '/patient', label: t('nav.myPassport'), active: location.pathname.startsWith('/patient') },
        { to: '/pricing-transparency', label: t('nav.procedurePricing'), active: location.pathname.startsWith('/pricing') },
        { to: '/live-consulting', label: t('nav.liveConsulting'), active: location.pathname.startsWith('/live-consulting') },
        { to: '/pharmacy-comparison', label: t('nav.medicinePrices'), active: location.pathname.startsWith('/pharmacy') },
        { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname.startsWith('/ambulance') },
      ];
    }
    // Anonymous public navigation
    return [
      { to: '/pricing-transparency', label: t('nav.procedurePricing'), active: location.pathname.startsWith('/pricing') },
      { to: '/live-consulting', label: t('nav.liveConsulting'), active: location.pathname.startsWith('/live-consulting') },
      { to: '/pharmacy-comparison', label: t('nav.medicinePrices'), active: location.pathname.startsWith('/pharmacy') },
      { to: '/blood-bank', label: t('nav.bloodBank'), active: location.pathname.startsWith('/blood-bank') },
      { to: '/ambulance-services', label: t('nav.ambulance'), active: location.pathname.startsWith('/ambulance') },
    ];
  })();

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-[#E5E7EB]">
      {/* Desktop Header: Clean, lightweight, zero-distortion single bar */}
      <div className="hidden lg:flex max-w-[1260px] mx-auto px-4 sm:px-6 h-16 items-center justify-between gap-4">
        <Link
          to="/"
          onClick={(e) => {
            if (isHome) e.preventDefault();
          }}
          className="flex items-center no-underline shrink-0"
          aria-label={t('nav.homeAria')}
        >
          <SushriqLogoAnimated
            autoPlay={false}
            playOnClick
            className="h-10 w-auto"
          />
        </Link>

        <nav className="flex items-center justify-center gap-1 lg:gap-2 h-full">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex items-center px-3 h-full whitespace-nowrap text-[13px] font-medium no-underline transition-colors ${
                item.active
                  ? 'text-[#FF5C00] font-semibold'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <span>{item.label}</span>
              {item.active && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#FF5C00] rounded-t-full" />
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <HeaderToolsMenu />
          <LanguageSwitcher compact />
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <span className="text-[13px] font-semibold text-[#0F172A] block leading-tight whitespace-nowrap">
                  {user.name}
                </span>
                <span className="text-[12px] font-medium text-[#FF5C00] capitalize block">
                  {t(`login.roles.${user.role}`, { defaultValue: user.role.replace('_', ' ') })}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="h-8 px-3.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#334155] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                {t('nav.signOut')}
              </button>
            </div>
          ) : (
            !isLogin && (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[12px] font-bold uppercase tracking-wider no-underline whitespace-nowrap transition-colors"
              >
                <span>{t('nav.signIn')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )
          )}
        </div>
      </div>

      {/* Mobile / Tablet Header */}
      <div className="lg:hidden relative px-4 h-14 flex items-center justify-between gap-2">
        <Link
          to="/"
          onClick={(e) => {
            if (isHome) e.preventDefault();
          }}
          className="flex items-center no-underline shrink-0"
          aria-label={t('nav.homeAria')}
        >
          <SushriqLogoAnimated
            autoPlay={false}
            playOnClick
            className="h-8 w-auto"
          />
        </Link>

        <div className="flex items-center gap-2 min-w-0">
          {isAuthenticated && user ? (
            <span className="text-[12px] font-semibold text-[#0F172A] truncate max-w-[120px]">
              {user.name}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? t('nav.closeMenuAria') : t('nav.openMenuAria')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-[12px] font-medium cursor-pointer border-0 shrink-0"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>{t('nav.menu')}</span>
          </button>
        </div>

        {mobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 top-14 z-40 bg-slate-900/35 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute left-3 right-3 top-[60px] z-50 rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl p-3 space-y-2 max-h-[calc(100dvh-80px)] overflow-y-auto overscroll-contain">
              <nav className="flex flex-col gap-1">
                {navLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-3.5 py-2.5 rounded-xl text-[14px] font-medium no-underline flex items-center justify-between transition-colors ${
                      item.active
                        ? 'bg-[#FFF4ED] text-[#FF5C00] font-semibold border border-[#FFD8C2]'
                        : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                  </Link>
                ))}
              </nav>

              <div className="border-t border-[#E5E7EB] pt-2.5 px-1 space-y-2.5">
                <ReadPageButton fullWidth />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openOnboardingTour();
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E5E7EB] text-[13px] font-medium cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <HelpCircle className="w-4 h-4 text-[#2563EB]" />
                  <span>{t('nav.guide')}</span>
                </button>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-2">
                    {t('nav.language')}
                  </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { code: 'en', label: 'English' },
                    { code: 'te', label: 'తెలుగు' },
                    { code: 'hi', label: 'हिन्दी' },
                  ].map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        i18n.changeLanguage(lang.code);
                        setMobileMenuOpen(false);
                      }}
                      className={`py-2 px-2 rounded-lg text-[12px] font-medium border cursor-pointer ${
                        i18n.language.startsWith(lang.code)
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#E5E7EB]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
                </div>
              </div>

              <div className="border-t border-[#E5E7EB] pt-2.5">
                {isAuthenticated && user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-red-50 text-red-700 border border-red-200 text-[13px] font-semibold cursor-pointer"
                  >
                    {t('nav.signOut')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/login');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#FF5C00] text-white border-0 text-[13px] font-semibold cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>{t('nav.signIn')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
