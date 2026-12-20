import React, { useEffect, useState } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  EmergencyCardData,
  loadPublicEmergencyCard,
  logEmergencyScan,
} from '../lib/emergencyCard';
import { announceAlert } from '../lib/tts';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { ReadAloudButton } from '../components/ui/ReadAloudButton';
import { ReadPageButton } from '../components/ui/ReadPageButton';
import { Droplets, AlertTriangle, Phone, ShieldAlert, HeartPulse, Cpu, ArrowLeft } from 'lucide-react';

export default function EmergencyAccessPage() {
  const { t, i18n } = useTranslation();
  const { token } = useParams<{ token: string }>();
  const location = useLocation();
  const [card, setCard] = useState<EmergencyCardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadPublicEmergencyCard(token || '', location.hash)
      .then((data) => {
        if (!cancelled) {
          setCard(data);
          if (data) {
            logEmergencyScan(data.token, data.patientId, 'qr_public_view').catch(() => {});
            const autoSpeech = [
              data.name,
              `${t('emergency.blood')}: ${data.bloodGroup}`,
              `${t('emergency.allergiesTitle')}: ${
                data.allergies.length
                  ? data.allergies.map((a) => a.allergen).join(', ')
                  : t('emergency.noAllergies')
              }`,
            ].join('. ');
            announceAlert(autoSpeech, i18n.resolvedLanguage || i18n.language || 'en');
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, location.hash]);

  const readAloudSummary = card
    ? [
        card.name,
        `${t('emergency.blood')}: ${card.bloodGroup}`,
        `${t('emergency.allergiesTitle')}: ${
          card.allergies.length
            ? card.allergies.map((a) => a.allergen).join(', ')
            : t('emergency.noAllergies')
        }`,
        card.chronicConditions.length
          ? `${t('emergency.conditionsTitle')}: ${card.chronicConditions.join(', ')}`
          : '',
        card.emergencyContact?.phone
          ? `${t('emergency.contactTitle')}: ${card.emergencyContact.name || ''} ${card.emergencyContact.phone}`
          : '',
      ]
        .filter(Boolean)
        .join('. ')
    : '';

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-6 sm:py-8 font-sans text-left">
      <div className="max-w-lg mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <LanguageSwitcher compact />
          <div className="flex items-center gap-2">
            <ReadPageButton />
            {readAloudSummary && <ReadAloudButton compact text={readAloudSummary} />}
          </div>
        </div>

        {/* Emergency Header Banner */}
        <div className="bg-red-600 text-white rounded-2xl p-5 shadow-md flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-red-100">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{t('emergency.banner')}</span>
            </div>
            <h1 className="text-[20px] font-bold leading-tight break-words">
              {loading ? t('emergency.loading') : card?.name || t('emergency.notFound')}
            </h1>
            {card && (
              <p className="text-[12.5px] text-red-100 break-words">
                {[
                  card.age !== undefined ? `${card.age} yrs` : null,
                  card.gender || null,
                  card.universalHealthId ? `ABHA: ${card.universalHealthId}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
          {card?.bloodGroup && (
            <div className="bg-white text-red-700 rounded-xl px-3.5 py-2 text-center shadow-xs shrink-0">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-500">
                <Droplets className="w-3 h-3" />
                {t('emergency.blood')}
              </div>
              <div className="text-[22px] font-extrabold leading-none mt-0.5">
                {card.bloodGroup}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="bg-white border border-[#E8ECF3] rounded-2xl p-8 text-center text-[13px] text-[#475569]">
            {t('emergency.retrieving')}
          </div>
        ) : !card ? (
          <div className="bg-white border border-[#E8ECF3] rounded-2xl p-6 text-center space-y-3">
            <p className="text-[14px] font-semibold text-[#0F172A]">
              {t('emergency.notFound')}
            </p>
            <p className="text-[13px] text-[#475569]">
              {t('emergency.notFoundDesc')}
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] hover:underline no-underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('emergency.goHome')}
            </Link>
          </div>
        ) : (
          <>
            {/* Critical Allergies */}
            <div className="bg-white border border-red-200 rounded-2xl p-5 space-y-3 shadow-xs">
              <h2 className="text-[14px] font-bold text-red-700 flex items-center gap-2 uppercase tracking-wide">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('emergency.allergiesTitle')}</span>
              </h2>
              {card.allergies.length === 0 ? (
                <p className="text-[13px] text-[#475569]">{t('emergency.noAllergies')}</p>
              ) : (
                <div className="space-y-2">
                  {card.allergies.map((a, idx) => (
                    <div
                      key={`${a.allergen}-${idx}`}
                      className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="text-[14px] font-bold text-red-950">{a.allergen}</div>
                        {a.reaction && (
                          <div className="text-[12px] text-red-800 mt-0.5">{a.reaction}</div>
                        )}
                      </div>
                      {a.severity && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold uppercase shrink-0">
                          {a.severity}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chronic Conditions & Implanted Devices */}
            {(card.chronicConditions.length > 0 || card.implantedDevices.length > 0) && (
              <div className="bg-white border border-[#E8ECF3] rounded-2xl p-5 space-y-4 shadow-xs">
                {card.chronicConditions.length > 0 && (
                  <div className="space-y-1.5">
                    <h2 className="text-[13px] font-bold text-[#0F172A] flex items-center gap-2 uppercase tracking-wide">
                      <HeartPulse className="w-4 h-4 text-[#2563EB] shrink-0" />
                      <span>{t('emergency.conditionsTitle')}</span>
                    </h2>
                    <ul className="list-disc list-inside text-[13.5px] text-[#1E293B] space-y-0.5">
                      {card.chronicConditions.map((c, idx) => (
                        <li key={`${c}-${idx}`}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {card.implantedDevices.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#E8ECF3]">
                    <h2 className="text-[13px] font-bold text-[#0F172A] flex items-center gap-2 uppercase tracking-wide">
                      <Cpu className="w-4 h-4 text-[#475569] shrink-0" />
                      <span>{t('emergency.implantsTitle')}</span>
                    </h2>
                    <ul className="list-disc list-inside text-[13.5px] text-[#1E293B] space-y-0.5">
                      {card.implantedDevices.map((d, idx) => (
                        <li key={`${d}-${idx}`}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Emergency Contact */}
            {card.emergencyContact?.phone && (
              <div className="bg-white border border-[#E8ECF3] rounded-2xl p-5 shadow-xs flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
                    {t('emergency.contactTitle')}{card.emergencyContact.relation ? ` (${card.emergencyContact.relation})` : ''}
                  </div>
                  <div className="text-[15px] font-bold text-[#0F172A] mt-0.5 truncate">
                    {card.emergencyContact.name || t('emergency.contactTitle')}
                  </div>
                  <div className="font-mono text-[13px] text-[#334155]">
                    {card.emergencyContact.phone}
                  </div>
                </div>
                <a
                  href={`tel:${card.emergencyContact.phone}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold no-underline shrink-0"
                >
                  <Phone className="w-4 h-4" />
                  {t('emergency.call')}
                </a>
              </div>
            )}

            <p className="text-center text-[11.5px] text-[#64748B] pt-1">
              {t('emergency.lastUpdated')}: {new Date(card.updatedAt).toLocaleString()} &middot; {t('emergency.scanLogged')}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
