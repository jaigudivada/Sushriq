import React from 'react';
import { AppHeader } from './AppHeader';
import { AppFooter } from './AppFooter';

export interface PageContainerProps {
  children: React.ReactNode;
  roleName?: string;
  hideFooter?: boolean;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  roleName,
  hideFooter = false
}) => {
  return (
    <div className="min-h-screen bg-transparent flex flex-col antialiased animate-page-enter">
      <AppHeader roleName={roleName} />
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>
      {!hideFooter && <AppFooter />}
    </div>
  );
};
