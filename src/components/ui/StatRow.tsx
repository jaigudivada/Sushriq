import React from 'react';

export interface StatItem {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: 'default' | 'accent' | 'warning' | 'success';
}

export interface StatRowProps {
  stats: StatItem[];
  className?: string;
}

export const StatRow: React.FC<StatRowProps> = ({ stats, className = '' }) => {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E8ECF3] border-y border-[#E8ECF3] py-4 my-6 ${className}`}
    >
      {stats.map((stat, idx) => {
        const toneColor =
          stat.tone === 'accent'
            ? 'text-[#2563EB]'
            : stat.tone === 'warning'
            ? 'text-amber-600'
            : stat.tone === 'success'
            ? 'text-emerald-600'
            : 'text-[#0F172A]';

        return (
          <div key={idx} className="py-2 sm:py-0 px-4 first:pl-0 last:pr-0 text-left">
            <span className="text-[13px] text-[#334155] font-normal block leading-5">
              {stat.label}
            </span>
            <span className={`text-[24px] font-semibold tracking-tight leading-8 mt-0.5 block ${toneColor}`}>
              {stat.value}
            </span>
            {stat.hint && (
              <span className="text-[12px] text-[#334155] block mt-0.5 leading-4">
                {stat.hint}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};
