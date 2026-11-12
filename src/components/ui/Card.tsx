import React from 'react';
import { clsx } from 'clsx';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  interactive = false,
  ...props
}) => (
  <div
    className={clsx(
      'bg-white border border-[#E8ECF3] rounded-xl shadow-none',
      interactive && 'hover:border-[#CBD5E1] hover:bg-[#F8FAFC] cursor-pointer transition-colors',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className
}) => <div className={clsx('p-5 border-b border-[#E8ECF3]', className)}>{children}</div>;

export const CardTitle: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className
}) => <h3 className={clsx('card-title text-base font-medium text-[#0F172A]', className)}>{children}</h3>;

export const CardDescription: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className
}) => <p className={clsx('text-[13px] text-[#94A3B8] mt-0.5 leading-5', className)}>{children}</p>;

export const CardContent: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className
}) => <div className={clsx('p-5', className)}>{children}</div>;

export const CardFooter: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className
}) => (
  <div className={clsx('px-5 py-3 border-t border-[#E8ECF3] bg-[#F8FAFC] rounded-b-xl flex items-center justify-between', className)}>
    {children}
  </div>
);
