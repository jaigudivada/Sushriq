import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { ArrowRight } from 'lucide-react';
import GlassSurface from '../ui/GlassSurface';
import { SushriqLogoAnimated } from '../ui/SushriqLogoAnimated';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import FolderFloat from '../ui/FolderFloat';
import SpecularButton from '../ui/SpecularButton';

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
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    <header className="sticky top-5 z-40 px-3 sm:px-6">
      {/* Desktop Header: Logo left | Center nav (animates into SVG on Home scroll) | Right controls */}
      <div className="hidden md:flex max-w-[1400px] mx-auto items-center justify-between gap-4">
        {/* Left: Brand Logo (no background) */}
        <Link
          to="/"
          onClick={(e) => {
            if (isHome) e.preventDefault();
          }}
          className={`flex items-center no-underline group shrink-0 transition-transform duration-300 origin-left ${
            isScrolled ? 'scale-[0.86]' : 'scale-100'
          }`}
          aria-label="Sushriq Home"
        >
          <SushriqLogoAnimated
            autoPlay={false}
            playOnClick
            className="h-12 lg:h-14 w-auto transition-transform group-hover:scale-[1.03]"
          />
        </Link>

        {/* Center: Navigation Links inside GlassSurface (on Home, animates into the hero SVG upon scrolling) */}
        <GlassSurface
          width="auto"
          height={48}
          borderRadius={24}
          borderWidth={0.11}
          distortionScale={-85}
          displace={0.35}
          redOffset={0}
          greenOffset={5}
          blueOffset={10}
          backgroundOpacity={0.28}
          saturation={1.2}
          blur={8}
          style={{
            backdropFilter: 'blur(4px) var(--filter-id) saturate(var(--glass-saturation, 1.2))',
            WebkitBackdropFilter: 'blur(4px) var(--filter-id) saturate(var(--glass-saturation, 1.2))',
          }}
          className={`px-2 transition-all duration-500 ease-out ${
            isHome && isScrolled
              ? 'translate-x-36 translate-y-16 scale-50 opacity-0 pointer-events-none'
              : 'translate-x-0 translate-y-0 scale-100 opacity-100'
          }`}
        >
          <nav className="flex items-center justify-center gap-3 lg:gap-6 px-2.5 lg:px-4 h-full">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center h-full whitespace-nowrap text-[13px] font-medium no-underline transition-colors ${
                  item.active
                    ? 'text-[#0A0A0C] font-semibold'
                    : 'text-[#1E293B] hover:text-[#0A0A0C]'
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF5C00]" />
                )}
              </Link>
            ))}
          </nav>
        </GlassSurface>

        {/* Right: Language Switcher & Auth Controls (outside liquidity) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <LanguageSwitcher compact />
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <span className="text-[13px] font-semibold text-[#0A0A0C] block leading-tight whitespace-nowrap">{user.name}</span>
                <span className="text-[10px] font-mono text-[#FF5C00] uppercase tracking-wider block">
                  {t(`login.roles.${user.role}`, { defaultValue: user.role.replace('_', ' ') })}
                </span>
              </div>
              <SpecularButton
                type="button"
                size="sm"
                radius={9999}
                tint="#FFFFFF"
                tintOpacity={0.84}
                blur={8}
                textColor="#1E293B"
                lineColor="#EF4444"
                baseColor="#E5E7EB"
                idleIntensity={0.2}
                glow={0.45}
                onClick={handleLogout}
                className="text-[12px] font-medium h-8 px-3 whitespace-nowrap"
              >
                {t('nav.signOut')}
              </SpecularButton>
            </div>
          ) : (
            !isLogin && (
              <Link to="/login" className="no-underline">
                <SpecularButton
                  size="sm"
                  radius={9999}
                  tint="#FF5C00"
                  tintOpacity={0.94}
                  textColor="#FFFFFF"
                  lineColor="#FFD6BE"
                  baseColor="#E04F00"
                  className="text-[12px] font-bold uppercase tracking-wider h-9 px-4 whitespace-nowrap"
                >
                  <span>{t('nav.signIn')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </SpecularButton>
              </Link>
            )
          )}
        </div>
      </div>

      {/* Mobile Header: GlassSurface bar + FolderFloat containing all header options */}
      <div className="md:hidden relative">
        <GlassSurface
          width="100%"
          height={60}
          borderRadius={24}
          refraction={false}
          backgroundOpacity={0.78}
          saturation={1.15}
          blur={14}
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.82)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
          className="w-full mx-auto"
        >
          <div className="w-full pl-4 pr-[88px] h-full flex items-center justify-between gap-2">
            <Link
              to="/"
              onClick={(e) => {
                if (isHome) e.preventDefault();
              }}
              className="flex items-center no-underline shrink-0"
              aria-label="Sushriq Home"
            >
              <SushriqLogoAnimated
                autoPlay={false}
                playOnClick
                className="h-9 w-auto"
              />
            </Link>
            {isAuthenticated && user ? (
              <span className="text-[11px] font-semibold text-[#0A0A0C] truncate max-w-[120px]">
                {user.name}
              </span>
            ) : null}
          </div>
        </GlassSurface>

        {/* FolderFloat holds ALL mobile header options cleanly without overlapping */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 z-30">
          <FolderFloat
            items={[
              ...navLinks.map((item) => ({ label: item.label, value: `route:${item.to}` })),
              { label: 'English (EN)', value: 'lang:en' },
              { label: 'తెలుగు (TE)', value: 'lang:te' },
              { label: 'हिन्दी (HI)', value: 'lang:hi' },
              isAuthenticated && user
                ? { label: t('nav.signOut'), value: 'auth:logout' }
                : { label: t('nav.signIn'), value: 'auth:login' },
            ]}
            label={t('nav.menu')}
            sublabel={`${navLinks.length + 4}`}
            trigger="click"
            direction="down"
            itemsShift={-128}
            closeOnSelect
            physics={false}
            drift={0.35}
            onSelect={(val) => {
              if (val.startsWith('route:')) {
                navigate(val.slice(6));
              } else if (val.startsWith('lang:')) {
                i18n.changeLanguage(val.slice(5));
              } else if (val === 'auth:login') {
                navigate('/login');
              } else if (val === 'auth:logout') {
                handleLogout();
              }
            }}
            folderColor="#0A0A0C"
            frontColor="#1E293B"
            paperColor="#FFF4ED"
            itemColor="#FFFFFF"
            itemTextColor="#0A0A0C"
            labelColor="#FFFFFF"
            width={68}
            height={40}
            radius={8}
            tabHeight={6}
            flapAngle={24}
            restAngle={10}
            spread={145}
            lift={28}
            tilt={3}
          />
        </div>
      </div>
    </header>
  );
};
