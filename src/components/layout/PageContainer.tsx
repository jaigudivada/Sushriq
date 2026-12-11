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
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-12 sm:pb-16">
        {children}
      </main>
      {!hideFooter && <AppFooter />}
    </div>
  );
};
