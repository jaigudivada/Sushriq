import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Menu, X, ArrowRight, ShieldCheck } from 'lucide-react';
import GlassSurface from '../ui/GlassSurface';

export interface AppHeaderProps {
  roleName?: string;
}

export const AppHeader: React.FC<AppHeaderProps> = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isLogin = location.pathname === '/login';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const role = isAuthenticated && user ? user.role : null;

  const navLinks = (() => {
    if (role === 'doctor') {
      return [
        { to: '/doctor', label: 'Doctor desk', active: location.pathname.startsWith('/doctor') },
        { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: 'Ambulance', active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: 'My profile', active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'receptionist') {
      return [
        { to: '/reception', label: 'Reception desk', active: location.pathname.startsWith('/reception') },
        { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: 'Ambulance', active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: 'My profile', active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'hospital_admin') {
      return [
        { to: '/admin/hospital', label: 'Hospital admin', active: location.pathname.startsWith('/admin/hospital') },
        { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: 'Ambulance', active: location.pathname.startsWith('/ambulance-services') },
        { to: '/profile', label: 'My profile', active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'ambulance_provider') {
      return [
        { to: '/ambulance-provider', label: 'Fleet desk', active: location.pathname.startsWith('/ambulance-provider') },
        { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: 'Ambulance', active: location.pathname === '/ambulance-services' },
        { to: '/profile', label: 'My profile', active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'main_admin' || role === 'admin') {
      return [
        { to: '/admin/main', label: 'System admin', active: location.pathname.startsWith('/admin/main') },
        { to: '/profile', label: 'My profile', active: location.pathname.startsWith('/profile') },
      ];
    }
    if (role === 'patient') {
      return [
        { to: '/patient', label: 'My passport', active: location.pathname.startsWith('/patient') },
        { to: '/pricing-transparency', label: 'Procedure pricing', active: location.pathname.startsWith('/pricing') },
        { to: '/tele-specialists', label: 'Tier-2/3 specialists', active: location.pathname.startsWith('/tele') },
        { to: '/pharmacy-comparison', label: 'Medicine prices', active: location.pathname.startsWith('/pharmacy') },
        { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
        { to: '/ambulance-services', label: 'Ambulance', active: location.pathname.startsWith('/ambulance') },
      ];
    }
    // Anonymous public navigation
    return [
      { to: '/pricing-transparency', label: 'Procedure pricing', active: location.pathname.startsWith('/pricing') },
      { to: '/tele-specialists', label: 'Tier-2/3 specialists', active: location.pathname.startsWith('/tele') },
      { to: '/pharmacy-comparison', label: 'Medicine prices', active: location.pathname.startsWith('/pharmacy') },
      { to: '/blood-bank', label: 'Blood bank', active: location.pathname.startsWith('/blood-bank') },
      { to: '/ambulance-services', label: 'Ambulance', active: location.pathname.startsWith('/ambulance') },
    ];
  })();

  return (
    <header className="sticky top-3 z-40 px-3 sm:px-6">
      <GlassSurface
        width="100%"
        height={64}
        borderRadius={32}
        distortionScale={-180}
        displace={0.5}
        backgroundOpacity={0.12}
        saturation={1.2}
        blur={11}
        className="max-w-[1180px] mx-auto"
      >
        <div className="w-full px-3 sm:px-5 h-full flex items-center justify-between">
        
        {/* Brand */}
        <div className="flex items-center space-x-8">
          <Link to="/" className="flex items-center no-underline group shrink-0">
            <img
              src="/Sushriq Logo svg.svg"
              alt="Sushriq"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center space-x-7 h-full">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center h-full text-[13px] font-semibold uppercase tracking-wider no-underline transition-colors ${
                  item.active
                    ? 'text-[#0A0A0C]'
                    : 'text-[#64748B] hover:text-[#0A0A0C]'
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF5C00]" />
                )}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right side controls */}
        <div className="flex items-center space-x-3">
          {isAuthenticated && user ? (
            <div className="flex items-center space-x-3">
              <div className="text-right hidden sm:block">
                <span className="text-[14px] font-semibold text-[#0A0A0C] block leading-tight">{user.name}</span>
                <span className="text-[11px] font-mono text-[#FF5C00] uppercase tracking-wider block">
                  {user.role.replace('_', ' ')}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[13px] font-medium text-[#475569] hover:text-red-600 hover:bg-[#F8FAFC] transition-colors py-1.5 px-3 rounded-md border border-[#E5E7EB] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            !isLogin && (
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-white bg-[#FF5C00] hover:bg-[#E04F00] transition-colors h-9 px-4 rounded-md no-underline cursor-pointer shadow-xs"
              >
                <span>Sign in</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-md border border-[#E5E7EB] text-[#475569] md:hidden hover:bg-[#F8FAFC] cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

      </div>
      </GlassSurface>

      {/* Mobile Nav Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-2 max-w-[1180px] mx-auto rounded-2xl border border-[#E5E7EB] bg-white/95 backdrop-blur-md shadow-lg px-4 py-3 space-y-1">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-[13px] font-semibold uppercase tracking-wider no-underline transition-colors ${
                item.active
                  ? 'text-[#FF5C00] bg-[#FFF4ED]'
                  : 'text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
};
