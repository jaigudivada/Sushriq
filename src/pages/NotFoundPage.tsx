import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BotAvatar } from 'bot-avatars';
import { ArrowLeft, Home } from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

export default function NotFoundPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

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
    <PageContainer roleName="404 Not Found">
      <div className="max-w-lg mx-auto py-12 sm:py-16 font-sans">
        <Card className="p-8 text-center space-y-5">
          <div className="flex justify-center">
            <BotAvatar type="hexagon" state="sleeping" size={76} shading="plastic" theme="light" />
          </div>

          <div className="space-y-2">
            <div className="text-[12px] font-mono font-semibold uppercase tracking-widest text-[#FF5C00]">
              Error 404
            </div>
            <h1 className="text-[26px] font-semibold text-[#0F172A] tracking-tight">
              Page not found
            </h1>
            <p className="text-[14px] text-[#475569] leading-relaxed">
              We couldn&apos;t find{' '}
              <span className="font-mono text-[13px] text-[#0F172A] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                {location.pathname}
              </span>
              . It may have been moved or the link might be mistyped.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to={homeUrl} className="no-underline">
              <Button variant="primary">
                <Home className="w-4 h-4 mr-1.5" />
                {user ? 'Go to Dashboard' : 'Go to Home'}
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Go Back
            </Button>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
