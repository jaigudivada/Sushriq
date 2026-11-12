import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', label, error, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5 text-left">
        {label && (
          <label htmlFor={inputId} className="text-[13px] font-medium text-[#0F172A]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`w-full h-11 px-3.5 bg-white border ${
            error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15' : 'border-[#E8ECF3] focus:border-[#2563EB] focus:ring-[#2563EB]/20'
          } rounded-lg text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 transition-colors ${className}`}
          {...props}
        />
        {error && <span className="text-[13px] text-red-600">{error}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
