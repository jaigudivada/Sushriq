import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth, UserRole } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { User, Stethoscope, ClipboardList, Building2, ShieldCheck, Ambulance } from 'lucide-react';

export interface DemoAccount {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  label: string;
  subtext: string;
}

const ROLE_ICON: Record<string, React.ReactNode> = {
  patient: <User className="w-4 h-4 text-[#FF5C00]" />,
  doctor: <Stethoscope className="w-4 h-4 text-[#2563EB]" />,
  receptionist: <ClipboardList className="w-4 h-4 text-[#0D9488]" />,
  hospital_admin: <Building2 className="w-4 h-4 text-[#7C3AED]" />,
  main_admin: <ShieldCheck className="w-4 h-4 text-[#DC2626]" />,
  ambulance_provider: <Ambulance className="w-4 h-4 text-[#D97706]" />,
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'pat-rahul',
    name: 'Rahul Mehra',
    phone: '+91 98765 43210',
    role: 'patient',
    label: 'Patient',
    subtext: 'Rahul Mehra',
  },
  {
    id: 'doc-vikram',
    name: 'Dr. Vikramaditya Reddy',
    email: 'dr.vikram@apollo.demo',
    role: 'doctor',
    label: 'Doctor',
    subtext: 'Dr. Vikramaditya (Cardiology)',
  },
  {
    id: 'rec-priya',
    name: 'Priya Verma',
    email: 'reception@apollo.demo',
    role: 'receptionist',
    label: 'Reception',
    subtext: 'Priya Verma (OPD Desk)',
  },
  {
    id: 'admin-apollo',
    name: 'Apollo Hospital Admin',
    email: 'admin@apollo.demo',
    role: 'hospital_admin',
    label: 'Hospital Admin',
    subtext: 'Apollo Health City',
  },
  {
    id: 'admin-main',
    name: 'Super Main Admin',
    email: 'admin@sushriq.demo',
    role: 'main_admin',
    label: 'Super Admin',
    subtext: 'System Governance',
  },
  {
    id: 'amb-godavari',
    name: 'Godavari Private EMS',
    email: 'godavari.ems@sushriq.demo',
    role: 'ambulance_provider',
    label: 'Ambulance',
    subtext: 'Godavari EMS (RJY)',
  },
];

interface DemoCredentialsProps {
  onSelectRole?: (role: UserRole) => void;
  className?: string;
}

export const DemoCredentialsButton: React.FC<DemoCredentialsProps> = ({ className = '' }) => {
  const { t } = useTranslation();
  const { loginAsDemo } = useAuth();
  const navigate = useNavigate();

  const handleQuickLogin = (role: UserRole) => {
    loginAsDemo(role);
    const routeMap: Record<string, string> = {
      patient: '/patient',
      doctor: '/doctor',
      receptionist: '/reception',
      main_admin: '/admin/main',
      hospital_admin: '/admin/hospital',
      ambulance_provider: '/ambulance-provider',
      admin: '/admin/main',
    };
    navigate(routeMap[role] || '/', { replace: true });
  };

  return (
    <div className={`w-full text-left space-y-3.5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/8">
        <span className="text-[12px] font-bold text-[#0A0A0C] uppercase tracking-wider">
          {t('login.demo.heading')}
        </span>
        <span className="text-[11px] text-[#1E293B]">{t('login.demo.subheading')}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        {DEMO_ACCOUNTS.map((acc) => (
          <button
            key={acc.id}
            type="button"
            onClick={() => handleQuickLogin(acc.role)}
            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-black/8 bg-white/60 backdrop-blur-sm hover:bg-[#FFF4ED]/90 hover:border-[#FF5C00] transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/80 border border-black/6 flex items-center justify-center shrink-0">
                {ROLE_ICON[acc.role] || <User className="w-4 h-4 text-[#1E293B]" />}
              </div>
              <div className="min-w-0">
                <span className="block text-[11px] font-bold text-[#FF5C00]">
                  {t(`login.roles.${acc.role}`, { defaultValue: acc.label })}
                </span>
                <span className="block text-[13px] font-medium text-[#0A0A0C] leading-snug truncate">
                  {acc.subtext}
                </span>
              </div>
            </div>
            <span className="text-[12px] text-[#1E293B] group-hover:text-[#FF5C00] font-semibold whitespace-nowrap shrink-0">
              {t('login.demo.loginArrow')}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
