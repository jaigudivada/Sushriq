import React from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, className = '' }) => {
  return (
    <div className={`space-y-1.5 pb-6 text-left ${className}`}>
      <h1 className="page-title text-2xl sm:text-[32px] sm:leading-[40px] font-semibold text-[#0F172A] -tracking-[0.01em]">
        {title}
      </h1>
      {subtitle && (
        <p className="text-[15px] leading-6 text-[#475569] max-w-[60ch]">
          {subtitle}
        </p>
      )}
    </div>
  );
};
