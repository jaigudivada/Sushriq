import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Menu, X } from 'lucide-react';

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

  const navLinks = [
    {
      to: '/pricing-transparency',
      label: 'Procedure pricing',
      active: location.pathname.startsWith('/pricing'),
    },
    {
      to: '/tele-specialists',
      label: 'Tier-2/3 specialists',
      active: location.pathname.startsWith('/tele'),
    },
    {
      to: '/emergency-passport',
      label: 'Emergency passport',
      active: location.pathname.startsWith('/emergency') || location.pathname.startsWith('/passport'),
    },
    {
      to: '/pharmacy-comparison',
      label: 'Medicine prices',
      active: location.pathname.startsWith('/pharmacy'),
    },
  ];

  return (
    <header className="bg-white sticky top-0 z-40 border-b border-[#E8ECF3] h-16">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between">
        
        {/* Brand */}
        <div className="flex items-center space-x-8">
          <Link to="/" className="flex items-center space-x-2.5 no-underline">
            {/* Gradient ONLY on logo mark */}
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#0E9F8E] via-[#2563EB] to-[#5B3FD0] flex items-center justify-center font-semibold text-white text-xs">
              S
            </div>
            <span className="font-semibold text-[17px] text-[#0F172A] tracking-tight">
              Sushriq
            </span>
          </Link>

          {/* Center Navigation Links: 15px medium, active = ink text with 2px accent underline */}
          <nav className="hidden md:flex items-center space-x-6 h-16">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center h-full text-[15px] font-medium no-underline transition-colors ${
                  item.active
                    ? 'text-[#0F172A]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#2563EB]" />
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
                <span className="text-[14px] font-medium text-[#0F172A] block leading-tight">{user.name}</span>
                <span className="text-[12px] text-[#94A3B8] block capitalize">{user.role.replace('_', ' ')}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[14px] font-medium text-[#475569] hover:text-red-600 hover:bg-[#F8FAFC] transition-colors py-1.5 px-3 rounded-lg border border-[#E8ECF3] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            !isLogin && (
              <Link
                to="/login"
                className="inline-flex items-center justify-center text-[14px] font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors h-9 px-4 rounded-lg no-underline cursor-pointer"
              >
                Sign in
              </Link>
            )
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg border border-[#E8ECF3] text-[#475569] md:hidden hover:bg-[#F8FAFC] cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {/* Mobile Nav Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E8ECF3] bg-white px-4 py-3 space-y-1">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-lg text-[14px] font-medium no-underline transition-colors ${
                item.active
                  ? 'text-[#2563EB] bg-[#EFF4FF]'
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
