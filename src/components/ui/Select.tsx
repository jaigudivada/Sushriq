import React from 'react';
import GlideSelect from './GlideSelect';

export interface SelectOption {
  value: string;
  label: string;
  tag?: string;
}

export interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  ariaLabel?: string;
}

export const Select: React.FC<SelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  className = '',
  size = 'md',
  disabled = false,
  ariaLabel = 'Select',
}) => {
  return (
    <GlideSelect
      options={options}
      value={value}
      onChange={(val) => onChange(val)}
      placeholder={placeholder}
      className={className}
      size={size as 'sm' | 'md' | 'lg'}
      disabled={disabled}
      ariaLabel={ariaLabel}
      fullWidth
    />
  );
};
