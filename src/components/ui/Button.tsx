import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'text' | 'default';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:opacity-50 disabled:pointer-events-none cursor-pointer transition-colors';

    const variants = {
      default: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF]',
      primary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF]',
      secondary: 'bg-white border border-[#E8ECF3] text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
      outline: 'bg-white border border-[#E8ECF3] text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
      ghost: 'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]',
      text: 'bg-transparent text-[#2563EB] hover:text-[#1D4ED8] p-0 h-auto font-medium',
    };

    const sizes = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-10 px-4 text-[15px]',
      lg: 'h-11 px-5 text-[15px]',
    };

    const sizeClass = variant === 'text' ? '' : sizes[size];

    return (
      <button
        ref={ref}
        className={`${baseStyles} ${variants[variant]} ${sizeClass} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
