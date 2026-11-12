import React from 'react';
import { clsx } from 'clsx';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'gradient';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className
}) => {
  const base = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[13px] font-medium leading-none';

  const variants = {
    default: 'text-[#2563EB] bg-[#EFF4FF]',
    secondary: 'text-[#475569] bg-[#F8FAFC]',
    outline: 'text-[#475569] border border-[#E8ECF3]',
    success: 'text-emerald-700 bg-emerald-50',
    warning: 'text-amber-700 bg-amber-50',
    gradient: 'text-[#2563EB] bg-[#EFF4FF]',
  };

  return <span className={clsx(base, variants[variant], className)}>{children}</span>;
};
