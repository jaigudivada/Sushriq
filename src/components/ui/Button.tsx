import React from 'react';
import SpecularButton from './SpecularButton';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'text' | 'default' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_CONFIG = {
  default: {
    tint: '#FF5C00',
    tintOpacity: 0.94,
    blur: 0,
    textColor: '#FFFFFF',
    lineColor: '#FFD6BE',
    baseColor: '#E04F00',
    idleIntensity: 0.35,
    glow: 0.9,
  },
  primary: {
    tint: '#FF5C00',
    tintOpacity: 0.94,
    blur: 0,
    textColor: '#FFFFFF',
    lineColor: '#FFD6BE',
    baseColor: '#E04F00',
    idleIntensity: 0.35,
    glow: 0.9,
  },
  dark: {
    tint: '#0A0A0C',
    tintOpacity: 0.94,
    blur: 0,
    textColor: '#FFFFFF',
    lineColor: '#FFFFFF',
    baseColor: '#334155',
    idleIntensity: 0.35,
    glow: 0.85,
  },
  secondary: {
    tint: '#FFFFFF',
    tintOpacity: 0.86,
    blur: 8,
    textColor: '#0A0A0C',
    lineColor: '#FF5C00',
    baseColor: '#CBD5E1',
    idleIntensity: 0.25,
    glow: 0.5,
  },
  outline: {
    tint: '#FFFFFF',
    tintOpacity: 0.86,
    blur: 8,
    textColor: '#0A0A0C',
    lineColor: '#FF5C00',
    baseColor: '#CBD5E1',
    idleIntensity: 0.25,
    glow: 0.5,
  },
  ghost: {
    tint: '#FFFFFF',
    tintOpacity: 0.16,
    blur: 4,
    textColor: '#1E293B',
    lineColor: '#FF5C00',
    baseColor: '#CBD5E1',
    idleIntensity: 0.15,
    glow: 0.35,
  },
} as const;

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', children, type = 'button', ...props }, ref) => {
    if (variant === 'text') {
      return (
        <button
          ref={ref}
          type={type}
          className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 font-medium bg-transparent text-[#FF5C00] hover:text-[#E04F00] p-0 h-auto cursor-pointer transition-colors disabled:opacity-50 disabled:pointer-events-none ${className}`}
          {...props}
        >
          {children}
        </button>
      );
    }

    const sizes = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-10 px-4 text-[14px]',
      lg: 'h-11 px-5 text-[15px]',
    };

    const cfg = VARIANT_CONFIG[variant] ?? VARIANT_CONFIG.primary;
    const radius = className.includes('rounded-full') ? 9999 : 8;

    return (
      <SpecularButton
        ref={ref}
        type={type}
        size={size}
        radius={radius}
        tint={cfg.tint}
        tintOpacity={cfg.tintOpacity}
        blur={cfg.blur}
        textColor={cfg.textColor}
        lineColor={cfg.lineColor}
        baseColor={cfg.baseColor}
        idleIntensity={cfg.idleIntensity}
        glow={cfg.glow}
        className={`whitespace-nowrap shrink-0 ${sizes[size]} ${className}`}
        {...props}
      >
        {children}
      </SpecularButton>
    );
  }
);

Button.displayName = 'Button';
