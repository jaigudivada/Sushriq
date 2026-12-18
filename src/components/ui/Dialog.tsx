import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

export interface DialogProps {
  isOpen?: boolean;
  open?: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md'
}) => {
  const visible = Boolean(isOpen ?? open);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (visible) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      document.body.dataset.modalOpen = 'true';
      window.dispatchEvent(new Event('sushriq-modal-state'));
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      delete document.body.dataset.modalOpen;
      window.dispatchEvent(new Event('sushriq-modal-state'));
    };
  }, [visible, onClose]);

  if (!visible) return null;

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-3xl'
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx(
          'bg-white border border-slate-200 rounded-xl shadow-xl w-full relative animate-in fade-in duration-150 flex flex-col',
          widthClasses[maxWidth],
          'max-h-[85dvh]'
        )}
      >
        {/* Fixed header */}
        <div className="flex items-start justify-between p-4 sm:p-5 pb-3 shrink-0">
          <div className="space-y-1 pr-8">
            {title && <h3 className="text-base font-bold text-slate-900">{title}</h3>}
            {description && <p className="text-xs text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(title || description) && (
          <div className="border-b border-slate-100 mx-5" />
        )}

        {/* Scrollable content */}
        <div className="overflow-y-auto p-4 sm:p-5 pt-3 pb-6 flex-1 min-h-0">
          {children}
        </div>
      </div>
    </div>
  );
};
