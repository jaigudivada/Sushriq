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
    queryRole === 'doctor' || queryRole === 'patient'
      ? queryRole
      : user?.role === 'doctor'
      ? 'doctor'
      : 'patient';

  const handleClose = () => {
    window.close();
    navigate(role === 'doctor' ? '/doctor' : '/live-consulting', { replace: true });
  };

  const queuedAcknowledged = searchParams.get('queuedAck') === '1';

  return (
    <TeleConsultationModal
      consultationId={consultationId}
      role={role}
      isFullPage
      initialQueuedAcknowledged={queuedAcknowledged}
      onClose={handleClose}
    />
  );
}
