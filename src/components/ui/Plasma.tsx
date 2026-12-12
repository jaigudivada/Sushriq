import React, { useEffect, useRef } from 'react';
import './Plasma.css';

export interface PlasmaProps extends React.HTMLAttributes<HTMLDivElement> {
  color?: string;
  speed?: number;
  direction?: 'forward' | 'reverse' | 'pingpong';
  scale?: number;
  twist?: number;
  wave?: number;
  softness?: number;
  shine?: number;
  brightness?: number;
  grain?: number;
  quality?: number;
  mouseInteractive?: boolean;
  intro?: boolean;
  fade?: number;
  opacity?: number;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
  className?: string;
}

/**
 * Pure CSS-composited Plasma backdrop (zero WebGL contexts) to prevent
 * WebGL CONTEXT_LOST_WEBGL errors and GPU lag across all browsers.
 */
export const Plasma: React.FC<PlasmaProps> = ({
  color = '#FF5C00',
  speed = 0.65,
  opacity = 0.44,
  brightness = 1.2,
  shine = 0.75,
  mouseInteractive = true,
  paused = false,
  className = '',
  style,
  ...rest
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !mouseInteractive || paused) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let raf = 0;
    let targetX = 0;
    let targetY = 0;

    const onMove = (e: PointerEvent) => {
      targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 18;
      targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 14;
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--plasma-mx', `${targetX.toFixed(1)}px`);
          el.style.setProperty('--plasma-my', `${targetY.toFixed(1)}px`);
        });
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mouseInteractive, paused]);

  const durationA = `${Math.max(10, Math.round(18 / Math.max(0.2, speed)))}s`;
  const durationB = `${Math.max(12, Math.round(24 / Math.max(0.2, speed)))}s`;
  const waveAlpha = Math.min(0.45, Math.max(0.08, opacity * 0.42 * brightness));
  const highlightAlpha = Math.min(0.32, Math.max(0.05, opacity * 0.28 * shine));

  return (
    <div
      ref={containerRef}
      className={`plasma-container${className ? ` ${className}` : ''}`}
      style={{
        ...style,
        ['--plasma-mx' as string]: '0px',
        ['--plasma-my' as string]: '0px',
      }}
      {...rest}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-12%',
          transform: 'translate3d(var(--plasma-mx), var(--plasma-my), 0)',
          transition: 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '-10%',
            left: '-8%',
            width: '68vw',
            height: '68vw',
            maxWidth: '820px',
            maxHeight: '820px',
            borderRadius: '50%',
            background: `radial-gradient(circle at 40% 40%, ${color} 0%, rgba(254, 140, 1, 0.45) 38%, rgba(255, 92, 0, 0) 72%)`,
            opacity: waveAlpha,
            filter: 'blur(72px)',
            animation: paused ? 'none' : `ambientFloatA ${durationA} ease-in-out infinite alternate`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-14%',
            right: '-10%',
            width: '64vw',
            height: '64vw',
            maxWidth: '780px',
            maxHeight: '780px',
            borderRadius: '50%',
            background: `radial-gradient(circle at 60% 60%, #FE8C01 0%, ${color} 35%, rgba(255, 92, 0, 0) 72%)`,
            opacity: highlightAlpha,
            filter: 'blur(84px)',
            animation: paused ? 'none' : `ambientFloatB ${durationB} ease-in-out infinite alternate`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '28%',
            right: '18%',
            width: '44vw',
            height: '44vw',
            maxWidth: '540px',
            maxHeight: '540px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255, 161, 1, 0.55) 0%, rgba(255, 92, 0, 0) 70%)',
            opacity: highlightAlpha * 0.85,
            filter: 'blur(68px)',
            animation: paused ? 'none' : `ambientFloatA ${durationB} ease-in-out infinite alternate-reverse`,
          }}
        />
      </div>
    </div>
  );
};

export default Plasma;
