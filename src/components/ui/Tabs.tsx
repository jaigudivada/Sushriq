import React, { createContext, useContext } from 'react';
import { clsx } from 'clsx';

interface TabsContextType {
  activeTab: string;
  setActiveTab: (value: string) => void;
  variant?: 'underline' | 'segmented';
}

const TabsContext = createContext<TabsContextType | undefined>(undefined);

export interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
  variant?: 'underline' | 'segmented' | 'gradient' | 'pill';
}

export const Tabs: React.FC<TabsProps> = ({
  value,
  onValueChange,
  children,
  className = '',
  variant = 'underline'
}) => {
  const normVariant = variant === 'gradient' || variant === 'pill' ? 'segmented' : variant;
  return (
    <TabsContext.Provider value={{ activeTab: value, setActiveTab: onValueChange, variant: normVariant }}>
      <div className={`w-full ${className}`}>{children}</div>
    </TabsContext.Provider>
  );
};

export const TabsList: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = ''
}) => {
  const context = useContext(TabsContext);
  const isSegmented = context?.variant === 'segmented';

  return (
    <div
      className={clsx(
        isSegmented
          ? 'flex items-center p-1 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg gap-1 w-full overflow-x-auto overflow-y-hidden'
          : 'flex items-center border-b border-[#E5E7EB] gap-4 sm:gap-6 w-full overflow-x-auto overflow-y-hidden',
        className
      )}
    >
      {children}
    </div>
  );
};

export interface TabsTriggerProps {
  value: string;
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}

export const TabsTrigger: React.FC<TabsTriggerProps> = ({
  value,
  children,
  className = '',
  icon
}) => {
  const context = useContext(TabsContext);
  if (!context) throw new Error('TabsTrigger must be used within Tabs');

  const isActive = context.activeTab === value;
  const isSegmented = context.variant === 'segmented';

  if (isSegmented) {
    return (
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        onClick={() => context.setActiveTab(value)}
        className={clsx(
          'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 text-[13px] font-medium rounded-md transition-colors cursor-pointer select-none min-h-[36px] whitespace-nowrap shrink-0',
          isActive
            ? 'bg-white text-[#0A0A0C] shadow-xs border border-[#E5E7EB]'
            : 'text-[#1E293B] hover:text-[#0A0A0C]',
          className
        )}
      >
        {icon && <span className={clsx(isActive ? 'text-[#FF5C00]' : 'text-[#334155]')}>{icon}</span>}
        <span>{children}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={() => context.setActiveTab(value)}
      className={clsx(
        'relative flex items-center gap-1.5 py-3 text-[14px] font-medium transition-colors cursor-pointer select-none border-b-2 -mb-[1px] whitespace-nowrap shrink-0',
        isActive
          ? 'text-[#0A0A0C] border-[#FF5C00]'
          : 'text-[#1E293B] hover:text-[#0A0A0C] border-transparent',
        className
      )}
    >
      {icon && <span className={clsx(isActive ? 'text-[#FF5C00]' : 'text-[#334155]')}>{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

export interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

export const TabsContent: React.FC<TabsContentProps> = ({ value, children, className = '' }) => {
  const context = useContext(TabsContext);
  if (!context) throw new Error('TabsContent must be used within Tabs');

  if (context.activeTab !== value) return null;

  return <div className={`pt-4 ${className}`}>{children}</div>;
};
