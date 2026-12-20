import React, { useState } from 'react';
import { isValidEmail, isValidMobile10, sanitizeMobile10 } from '../../lib/patientIdentity';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    { className = '', label, error, id, type, inputMode, maxLength, pattern, onChange, onBlur, onInvalid, ...props },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const [touched, setTouched] = useState(false);

    const isTel = type === 'tel';
    const isEmail = type === 'email';

    const valueStr = props.value !== undefined && props.value !== null ? String(props.value) : '';
    let autoError: string | undefined;
    if (touched && valueStr.trim().length > 0) {
      if (isTel && !isValidMobile10(valueStr)) {
        autoError = 'Please enter a valid 10-digit mobile number (digits only).';
      } else if (isEmail && !isValidEmail(valueStr)) {
        autoError = 'Please enter a valid email address.';
      }
    }
    const displayError = error || autoError;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isTel) {
        const cleaned = sanitizeMobile10(e.target.value);
        if (cleaned !== e.target.value) {
          e.target.value = cleaned;
        }
        if (cleaned.length > 0 && cleaned.length < 10) {
          e.target.setCustomValidity('Please enter a valid 10-digit mobile number (digits only).');
        } else {
          e.target.setCustomValidity('');
        }
      } else if (isEmail) {
        const trimmed = e.target.value.trim();
        if (trimmed.length > 0 && !isValidEmail(trimmed)) {
          e.target.setCustomValidity('Please enter a valid email address.');
        } else {
          e.target.setCustomValidity('');
        }
      }
      if (onChange) onChange(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setTouched(true);
      if (isTel) {
        const cleaned = sanitizeMobile10(e.target.value);
        if (cleaned.length > 0 && cleaned.length < 10) {
          e.target.setCustomValidity('Please enter a valid 10-digit mobile number (digits only).');
        } else {
          e.target.setCustomValidity('');
        }
      } else if (isEmail) {
        const trimmed = e.target.value.trim();
        if (trimmed.length > 0 && !isValidEmail(trimmed)) {
          e.target.setCustomValidity('Please enter a valid email address.');
        } else {
          e.target.setCustomValidity('');
        }
      }
      if (onBlur) onBlur(e);
    };

    const handleInvalid = (e: React.InvalidEvent<HTMLInputElement>) => {
      setTouched(true);
      if (isTel && !isValidMobile10(e.currentTarget.value)) {
        e.currentTarget.setCustomValidity('Please enter a valid 10-digit mobile number (digits only).');
      } else if (isEmail && !isValidEmail(e.currentTarget.value)) {
        e.currentTarget.setCustomValidity('Please enter a valid email address.');
      }
      if (onInvalid) onInvalid(e);
    };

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
          type={type}
          inputMode={isTel ? inputMode ?? 'numeric' : inputMode}
          maxLength={isTel ? maxLength ?? 10 : maxLength}
          pattern={isTel ? pattern ?? '\\d{10}' : pattern}
          onChange={handleChange}
          onBlur={handleBlur}
          onInvalid={handleInvalid}
          className={`w-full h-11 px-3.5 bg-white border ${
            displayError
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
              : 'border-[#E8ECF3] focus:border-[#2563EB] focus:ring-[#2563EB]/20'
          } rounded-lg text-[15px] text-[#0F172A] placeholder:text-[#334155] focus:outline-none focus:ring-2 transition-colors ${className}`}
          {...props}
        />
        {displayError && <span className="text-[13px] text-red-600">{displayError}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
