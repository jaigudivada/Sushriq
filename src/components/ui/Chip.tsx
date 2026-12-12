import React from 'react';
import { clsx } from 'clsx';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
  count?: number | string;
  size?: 'sm' | 'md';
}

export const Chip: React.FC<ChipProps> = ({
  active = false,
  children,
  icon,
  count,
  size = 'md',
  className = '',
  ...props
}) => {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer select-none',
        size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-9 px-3 text-[14px]',
        active
          ? 'bg-[#EFF4FF] text-[#2563EB] border border-[#2563EB]/20'
          : 'bg-transparent text-[#1E293B] hover:text-[#0F172A] hover:bg-[#F8FAFC] border border-transparent',
        className
      )}
      {...props}
    >
      {icon && <span className={clsx(active ? 'text-[#2563EB]' : 'text-[#334155]')}>{icon}</span>}
      <span>{children}</span>
      {count !== undefined && (
        <span
          className={clsx(
            'text-[11px] px-1.5 py-0.2 rounded font-normal leading-tight',
            active ? 'bg-[#2563EB]/10 text-[#2563EB]' : 'bg-[#E8ECF3] text-[#1E293B]'
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
};
