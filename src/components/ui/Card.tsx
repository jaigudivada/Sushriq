import React from 'react';
import { clsx } from 'clsx';
import GlassSurface from './GlassSurface';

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
  <GlassSurface
    width="100%"
    height="auto"
    borderRadius={28}
    borderWidth={0.09}
    distortionScale={-200}
    displace={0.5}
    redOffset={0}
    greenOffset={12}
    blueOffset={24}
    backgroundOpacity={0.08}
    saturation={1.25}
    blur={9}
    className={clsx(
      'glass-surface--card h-full',
      interactive && 'cursor-pointer transition-all'
    )}
  >
    <div
      className={clsx('w-full h-full', className ? className.replace(/\bbg-white\b/g, '') : '')}
      {...props}
    >
      {children}
    </div>
  </GlassSurface>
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
