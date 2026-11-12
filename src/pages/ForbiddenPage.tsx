import React from 'react';
import { Link } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ForbiddenPage() {
  const { user } = useAuth();

  const roleHomeMap: Record<string, string> = {
    patient: '/patient',
    doctor: '/doctor',
    receptionist: '/reception',
    main_admin: '/admin/main',
    hospital_admin: '/admin/hospital',
    admin: '/admin/main',
  };

  const homeUrl = user?.role ? roleHomeMap[user.role] || '/' : '/';

  return (
    <PageContainer roleName="Access Denied">
      <div className="max-w-md mx-auto text-center py-16 space-y-5 font-sans">
        <div className="w-14 h-14 rounded-xl bg-surface border border-border text-ink flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6 text-muted" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-24 font-semibold text-ink">403 — Access forbidden</h1>
          <p className="text-14 text-muted">
            Your account ({user?.role?.replace('_', ' ') || 'anonymous'}) does not have permission to access this resource.
          </p>
        </div>

        <div className="pt-2 flex justify-center gap-3">
          <Link to={homeUrl}>
            <Button variant="primary">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Return to my portal
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">Home</Button>
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}
