import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  buildEmergencyQrText,
  buildEmergencyQrUrl,
  EmergencyCardData,
  syncEmergencyCard,
} from '../../lib/emergencyCard';
import { QrCode, Download, ExternalLink, ShieldAlert, Droplets } from 'lucide-react';

interface EmergencyQrCardProps {
  patient: any;
  user?: any;
  compact?: boolean;
}

export const EmergencyQrCard: React.FC<EmergencyQrCardProps> = ({
  patient,
  user,
  compact = false,
}) => {
  const { t } = useTranslation();
  const [card, setCard] = useState<EmergencyCardData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [syncing, setSyncing] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!patient && !user) return;
    let cancelled = false;
    setSyncing(true);
    setError(null);

    (async () => {
      try {
        const synced = await syncEmergencyCard(patient, user);
        if (!synced || cancelled) return;
        const url = buildEmergencyQrUrl(synced);
        const qrContent = buildEmergencyQrText(synced);
        const dataUrl = await QRCode.toDataURL(qrContent, {
          width: 360,
          margin: 2,
          errorCorrectionLevel: 'L',
          color: {
            dark: '#0F172A',
            light: '#FFFFFF',
          },
        });
        if (!cancelled) {
          setCard(synced);
          setQrUrl(url);
          setQrDataUrl(dataUrl);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Unable to generate emergency QR code.');
        }
      } finally {
        if (!cancelled) setSyncing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    patient?.id,
    patient?.userId,
    patient?.name,
    patient?.bloodGroup,
    patient?.blood_group,
    patient?.phone,
    patient?.universalHealthId,
    patient?.universal_health_id,
    JSON.stringify(patient?.allergies || []),
    JSON.stringify(patient?.chronicConditions || patient?.chronic_conditions || []),
    JSON.stringify(patient?.implantedDevices || patient?.implanted_devices || []),
    JSON.stringify(patient?.emergencyContact || {}),
    user?.id,
  ]);

  const handleDownload = () => {
    if (!qrDataUrl || !card) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `sushriq-emergency-qr-${card.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.click();
  };

  if (!patient && !user) return null;

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardContent className={compact ? 'p-4 space-y-3' : 'p-5 space-y-4'}>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-[14px] font-semibold text-[#0F172A] flex items-center gap-2">
              <QrCode className="w-4 h-4 text-red-600 shrink-0" />
              <span>{t('emergency.qrCardTitle')}</span>
            </h2>
            <p className="text-[12px] text-[#334155]">
              {t('emergency.qrCardDesc')}
            </p>
          </div>
          {card?.bloodGroup && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[12px] font-bold shrink-0">
              <Droplets className="w-3.5 h-3.5" />
              {card.bloodGroup}
            </span>
          )}
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12px]">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
          <div className="w-40 h-40 rounded-xl border border-[#E8ECF3] bg-white p-2 flex items-center justify-center shrink-0 shadow-xs">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Emergency QR code for ${card?.name || 'patient'}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-[11px] text-[#64748B] text-center">
                {syncing ? 'Generating QR...' : 'QR unavailable'}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2 text-[12.5px] text-[#1E293B] w-full">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] space-y-1.5">
              <div className="font-semibold text-[#0F172A] truncate">
                {card?.name || patient?.name || user?.name}
              </div>
              {card?.universalHealthId && (
                <div className="font-mono text-[11.5px] text-[#2563EB] truncate">
                  ABHA: {card.universalHealthId}
                </div>
              )}
              <div className="flex items-start gap-1.5 text-[12px]">
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F172A]">Allergies:</strong>{' '}
                  {card?.allergies?.length
                    ? card.allergies.map((a) => a.allergen).join(', ')
                    : 'None reported'}
                </span>
              </div>
              {card?.emergencyContact?.phone && (
                <div className="text-[12px]">
                  <strong className="text-[#0F172A]">ICE:</strong>{' '}
                  {card.emergencyContact.name ? `${card.emergencyContact.name} · ` : ''}
                  <span className="font-mono">{card.emergencyContact.phone}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!qrDataUrl}
                onClick={handleDownload}
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                {t('emergency.downloadQr')}
              </Button>
              {qrUrl && (
                <a
                  href={qrUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[12px] font-medium no-underline transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  {t('emergency.previewCard')}
                </a>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
