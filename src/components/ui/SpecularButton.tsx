import React, { useEffect, useRef } from 'react';
import './SpecularButton.css';

export interface SpecularButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  tint?: string;
  tintOpacity?: number;
  blur?: number;
  textColor?: string;
  lineColor?: string;
  baseColor?: string;
  intensity?: number;
  idleIntensity?: number;
  shineSize?: number;
  shineFade?: number;
  thickness?: number;
  glow?: number;
  speed?: number;
  followMouse?: boolean;
  proximity?: number;
  autoAnimate?: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const SpecularButton = React.forwardRef<HTMLButtonElement, SpecularButtonProps>(
  (
    {
      children = 'Get Started',
      size = 'lg',
      radius = 18,
      tint = '#ffffff',
      tintOpacity = 0.04,
      blur = 0,
      textColor = '#f5f5f5',
      lineColor = '#ffffff',
      baseColor = '#525252',
      intensity = 1,
      idleIntensity = 0.35,
      thickness = 1.2,
      glow = 1,
      followMouse = true,
      proximity = 250,
      disabled = false,
      onClick,
      className = '',
      type = 'button',
      style,
      ...rest
    },
    forwardedRef
  ) => {
    const innerRef = useRef<HTMLButtonElement | null>(null);

    const setRef = (node: HTMLButtonElement | null) => {
      innerRef.current = node;
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    };

    useEffect(() => {
      const btn = innerRef.current;
      if (!btn || !followMouse || disabled) return undefined;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return undefined;

      let raf = 0;
      let lastX = 0;
      let lastY = 0;
      let pressTimer: ReturnType<typeof setTimeout> | undefined;

      const updateSpot = () => {
        raf = 0;
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = Math.max(rect.left - lastX, 0, lastX - rect.right);
        const dy = Math.max(rect.top - lastY, 0, lastY - rect.bottom);
        const dist = Math.hypot(dx, dy);
        if (dist > proximity) {
          btn.style.setProperty('--sb-near', '0');
          return;
        }
        const t = clamp(1 - dist / Math.max(1, proximity), 0, 1);
        const near = t * t * (3 - 2 * t);
        const px = ((lastX - rect.left) / rect.width) * 100;
        const py = ((lastY - rect.top) / rect.height) * 100;
        btn.style.setProperty('--sb-mx', `${clamp(px, -30, 130).toFixed(1)}%`);
        btn.style.setProperty('--sb-my', `${clamp(py, -30, 130).toFixed(1)}%`);
        btn.style.setProperty('--sb-near', near.toFixed(3));
      };

      const onPointerMove = (e: PointerEvent) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (!raf) raf = requestAnimationFrame(updateSpot);
      };

      const onPointerDown = (e: PointerEvent) => {
        lastX = e.clientX;
        lastY = e.clientY;
        updateSpot();
        btn.style.setProperty('--sb-press', '1');
        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => {
          btn.style.setProperty('--sb-press', '0');
        }, 220);
      };

      const onLeave = () => {
        btn.style.setProperty('--sb-near', '0');
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      btn.addEventListener('pointerdown', onPointerDown);
      document.documentElement.addEventListener('pointerleave', onLeave);

      return () => {
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(pressTimer);
        window.removeEventListener('pointermove', onPointerMove);
        btn.removeEventListener('pointerdown', onPointerDown);
        document.documentElement.removeEventListener('pointerleave', onLeave);
      };
    }, [followMouse, proximity, disabled]);

    return (
      <button
        ref={setRef}
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={`specular-button specular-button--${size}${className ? ` ${className}` : ''}`}
        style={
          {
            '--sb-radius': `${radius}px`,
            '--sb-tint': tint,
            '--sb-tint-opacity': tintOpacity,
            '--sb-blur': `${blur}px`,
            '--sb-text-color': textColor,
            '--sb-line-color': lineColor,
            '--sb-base-color': baseColor,
            '--sb-thickness': `${Math.max(0.5, thickness)}px`,
            '--sb-intensity': Math.max(0, intensity),
            '--sb-idle': clamp(idleIntensity, 0, 1),
            '--sb-glow': Math.max(0, glow),
            ...style,
          } as React.CSSProperties
        }
        {...rest}
      >
        <span className="specular-button__rim" aria-hidden="true" />
        <span className="specular-button__pool" aria-hidden="true" />
        <span className="specular-button__label">{children}</span>
      </button>
    );
  }
);

SpecularButton.displayName = 'SpecularButton';

export default SpecularButton;
