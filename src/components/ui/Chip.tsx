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
          ? 'bg-[#FFF4ED] text-[#FF5C00] border border-[#FF5C00] font-semibold'
          : 'bg-white text-[#334155] hover:text-[#0F172A] hover:bg-[#F8FAFC] border border-[#E2E8F0]',
        className
      )}
      {...props}
    >
      {icon && <span className={clsx(active ? 'text-[#FF5C00]' : 'text-[#64748B]')}>{icon}</span>}
      <span>{children}</span>
      {count !== undefined && (
        <span
          className={clsx(
            'text-[12px] px-1.5 py-0.2 rounded font-normal leading-tight',
            active ? 'bg-[#FF5C00]/10 text-[#FF5C00]' : 'bg-[#F1F5F9] text-[#334155]'
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
};
