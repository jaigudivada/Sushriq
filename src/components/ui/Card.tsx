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
  const [isMobile, setIsMobile] = React.useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const cleaned = className ? className.replace(/\bbg-white\b/g, '').trim() : '';
  const tokens = cleaned ? cleaned.split(/\s+/) : [];
  const outerClasses = tokens.filter((t) => LAYOUT_CLASS_RE.test(t)).join(' ');
  const innerClasses = tokens.filter((t) => !LAYOUT_CLASS_RE.test(t)).join(' ');

  return (
    <GlassSurface
      width="100%"
      height="auto"
      borderRadius={20}
      borderWidth={0.04}
      refraction={!isMobile}
      distortionScale={-32}
      displace={0.2}
      redOffset={0}
      greenOffset={2}
      blueOffset={4}
      backgroundOpacity={isMobile ? 0.72 : 0.6}
      saturation={1.1}
      blur={14}
      style={
        isMobile
          ? {
              backgroundColor: 'rgba(255, 255, 255, 0.78)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }
          : {
              backdropFilter: 'blur(8px) var(--filter-id) saturate(var(--glass-saturation, 1.1))',
              WebkitBackdropFilter: 'blur(8px) var(--filter-id) saturate(var(--glass-saturation, 1.1))',
            }
      }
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
