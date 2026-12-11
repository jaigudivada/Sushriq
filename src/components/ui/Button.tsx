import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'text' | 'default' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center whitespace-nowrap shrink-0 font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/25 disabled:opacity-50 disabled:pointer-events-none cursor-pointer transition-colors';

    const variants = {
      default: 'bg-[#FF5C00] text-white hover:bg-[#E04F00] active:bg-[#C94400]',
      primary: 'bg-[#FF5C00] text-white hover:bg-[#E04F00] active:bg-[#C94400]',
      dark: 'bg-[#0A0A0C] text-white hover:bg-neutral-800 active:bg-black border border-neutral-800',
      secondary: 'bg-white border border-[#E5E7EB] text-[#0A0A0C] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
      outline: 'bg-white border border-[#E5E7EB] text-[#0A0A0C] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
      ghost: 'bg-transparent text-[#475569] hover:text-[#0A0A0C] hover:bg-[#F8FAFC]',
      text: 'bg-transparent text-[#FF5C00] hover:text-[#E04F00] p-0 h-auto font-medium',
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
