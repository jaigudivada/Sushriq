import React from 'react';
import { clsx } from 'clsx';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'gradient' | 'orange' | 'dark';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className
}) => {
  const base = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[13px] font-medium leading-none';

  const variants = {
    default: 'text-[#FF5C00] bg-[#FFF4ED] border border-[#FFD8C2]',
    orange: 'text-white bg-[#FF5C00] font-semibold',
    dark: 'text-neutral-200 bg-[#0A0A0C] border border-neutral-800',
    secondary: 'text-[#475569] bg-[#F8FAFC]',
    outline: 'text-[#475569] border border-[#E5E7EB]',
    success: 'text-emerald-700 bg-emerald-50 border border-emerald-200',
    warning: 'text-amber-700 bg-amber-50 border border-amber-200',
    gradient: 'text-[#FF5C00] bg-[#FFF4ED]',
  };

  return <span className={clsx(base, variants[variant], className)}>{children}</span>;
};
