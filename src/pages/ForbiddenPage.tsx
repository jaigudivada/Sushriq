import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ForbiddenPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const roleHomeMap: Record<string, string> = {
    patient: '/patient',
    doctor: '/doctor',
    receptionist: '/reception',
    main_admin: '/admin/main',
    hospital_admin: '/admin/hospital',
    ambulance_provider: '/ambulance-provider',
    admin: '/admin/main',
  };

  const homeUrl = user?.role ? roleHomeMap[user.role] || '/' : '/';

  return (
    <PageContainer roleName={t('forbidden.title')}>
      <div className="max-w-md mx-auto text-center py-16 space-y-5 font-sans">
        <div className="w-14 h-14 rounded-xl bg-surface border border-border text-ink flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6 text-muted" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-[24px] font-semibold text-ink">{t('forbidden.title')}</h1>
          <p className="text-[14px] text-muted">
            {t('forbidden.message')}
          </p>
        </div>

        <div className="pt-2 flex justify-center gap-3">
          <Link to={homeUrl}>
            <Button variant="primary">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> {t('forbidden.goHome')}
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">{t('common.back')}</Button>
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
