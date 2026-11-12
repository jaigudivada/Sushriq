import React, { useState } from 'react';
import { Shield, Stethoscope, UserCog, User, ChevronDown } from 'lucide-react';

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: 'main_admin' | 'hospital_admin' | 'doctor' | 'receptionist' | 'patient';
  hospitalName?: string;
  description: string;
  badgeColor: string;
  icon: any;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'main_admin',
    name: 'Super Main Admin',
    email: 'admin@sushriq.demo',
    password: 'Sushriq#Admin2026!',
    role: 'main_admin',
    description: 'System-wide governance & hospital registry',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: Shield,
  },
  {
    id: 'hosp_admin_apollo',
    name: 'Apollo Hospital Admin',
    email: 'admin@apollo.demo',
    password: 'Sushriq#Apollo2026!',
    role: 'hospital_admin',
    hospitalName: 'Apollo Health City',
    description: 'Hospital & department staff operations',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: UserCog,
  },
  {
    id: 'doc_vikram',
    name: 'Dr. Vikramaditya Reddy',
    email: 'dr.vikram@apollo.demo',
    password: 'Doctor#Vikram2026!',
    role: 'doctor',
    hospitalName: 'Apollo Health City',
    description: 'Cardiology (Tele-consultation enabled)',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
    icon: Stethoscope,
  },
  {
    id: 'rec_priya',
    name: 'Priya Verma (Receptionist)',
    email: 'reception@apollo.demo',
    password: 'Reception#Priya2026!',
    role: 'receptionist',
    hospitalName: 'Apollo Health City',
    description: 'OPD check-ins, queue & record intake',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: UserCog,
  },
  {
    id: 'pat_rahul',
    name: 'Rahul Mehra (Patient)',
    email: 'rahul.mehra@demo.in',
    phone: '+91 98765 43210',
    password: '', // Patient logs in via OTP
    role: 'patient',
    description: 'ABHA: ABHA-2026-9021-4412 (OTP: see hint)',
    badgeColor: 'bg-green-100 text-green-800 border-green-200',
    icon: User,
  },
];

interface DemoCredentialsButtonProps {
  onSelectDemo?: (account: DemoAccount) => void;
  className?: string;
}

export const DemoCredentialsButton: React.FC<DemoCredentialsButtonProps> = ({
  onSelectDemo,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (account: DemoAccount) => {
    if (onSelectDemo) {
      onSelectDemo(account);
    }
    setIsOpen(false);
  };

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
      >
        <span>Demo accounts</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 mt-2 w-80 bg-white border border-[#E8ECF3] rounded-xl shadow-lg z-50 overflow-hidden divide-y divide-[#E8ECF3] max-h-[75vh] overflow-y-auto">
            <div className="p-3 bg-[#F8FAFC] flex items-center justify-between text-[13px]">
              <span className="font-medium text-[#0F172A]">Demo credentials</span>
              <span className="text-[12px] text-[#94A3B8]">Click to fill</span>
            </div>

            <div className="p-2 space-y-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const IconComponent = acc.icon;
                return (
                  <div
                    key={acc.id}
                    onClick={() => handleSelect(acc)}
                    className="p-2.5 border border-gray-100 hover:border-blue-200 bg-white hover:bg-blue-50/50 rounded-lg cursor-pointer transition-all duration-150 group"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-md bg-gray-100 text-gray-700 group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
                          <IconComponent className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-gray-900 group-hover:text-blue-700">
                            {acc.name}
                          </div>
                          {acc.hospitalName && (
                            <div className="text-[11px] text-gray-500">{acc.hospitalName}</div>
                          )}
                        </div>
                      </div>
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded border ${acc.badgeColor}`}>
                        {acc.role.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="text-[11px] text-gray-500 mb-1.5">
                      {acc.description}
                    </div>

                    <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between text-[11px] font-mono text-gray-600">
                      <span>{acc.phone || acc.email}</span>
                      <span className="text-blue-600 font-sans font-medium text-[11px]">Use &rarr;</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
