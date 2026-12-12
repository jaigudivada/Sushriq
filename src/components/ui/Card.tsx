import React from 'react';
import { clsx } from 'clsx';
import GlassSurface from './GlassSurface';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

const LAYOUT_CLASS_RE = /^(?:(?:sm|md|lg|xl|2xl):)?(?:col-span-|row-span-|col-start-|col-end-|w-|min-w-|max-w-|mx-|my-|mt-|mb-|ml-|mr-|flex-1|shrink-0|self-)/;

export const Card: React.FC<CardProps> = ({
  children,
  className,
  interactive = false,
  ...props
}) => {
  const cleaned = className ? className.replace(/\bbg-white\b/g, '').trim() : '';
  const tokens = cleaned ? cleaned.split(/\s+/) : [];
  const outerClasses = tokens.filter((t) => LAYOUT_CLASS_RE.test(t)).join(' ');
  const innerClasses = tokens.filter((t) => !LAYOUT_CLASS_RE.test(t)).join(' ');

  return (
    <GlassSurface
      width="100%"
      height="auto"
      borderRadius={16}
      refraction={false}
      backgroundOpacity={0.72}
      saturation={1.1}
      blur={8}
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.84)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid rgba(15, 23, 42, 0.08)',
        boxShadow:
          '0 1px 3px rgba(15, 23, 42, 0.05), 0 8px 28px -4px rgba(255, 92, 0, 0.09), 0 0 36px 2px rgba(255, 92, 0, 0.055), 0 12px 32px -8px rgba(15, 23, 42, 0.06)',
      }}
      className={clsx(
        'glass-surface--card h-full',
        outerClasses,
        interactive && 'cursor-pointer transition-all'
      )}
    >
      <div className={clsx('w-full h-full', innerClasses)} {...props}>
        {children}
      </div>
    </GlassSurface>
  );
};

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
