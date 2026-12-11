import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { TeleConsultationModal } from '../components/teleconsult/TeleConsultationModal';
import { useAuth } from '../context/AuthContext';

export default function TeleConsultationPage() {
  const { consultationId } = useParams<{ consultationId: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!consultationId) {
    return null;
  }

  const queryRole = searchParams.get('role');
  const role: 'patient' | 'doctor' =
    queryRole === 'patient' || queryRole === 'doctor'
      ? queryRole
      : user?.role === 'doctor'
      ? 'doctor'
      : 'patient';

  const handleClose = () => {
    window.close();
    navigate(role === 'doctor' ? '/doctor' : '/tele-specialists', { replace: true });
  };

  return (
    <TeleConsultationModal
      consultationId={consultationId}
      role={role}
      isFullPage
      onClose={handleClose}
    />
  );
}
