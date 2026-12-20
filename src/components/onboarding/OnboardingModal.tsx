import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Scale,
  Video,
  Pill,
  Ambulance,
  X,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import { ReadAloudButton } from '../ui/ReadAloudButton';
import { stopSpeaking } from '../../lib/tts';

const ONBOARDING_STORAGE_KEY = 'sushriq_onboarding_done_v1';

export function openOnboardingTour() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('sushriq-open-onboarding'));
  }
}

export const OnboardingModal: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seen = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!seen) {
      // Show on first run without blocking initial paint
      const timer = setTimeout(() => setOpen(true), 500);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const handleOpen = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener('sushriq-open-onboarding', handleOpen);
    return () => window.removeEventListener('sushriq-open-onboarding', handleOpen);
  }, []);

  const handleClose = () => {
    stopSpeaking();
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const steps = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-[#FF5C00]" />,
      title: t('onboarding.step1Title'),
      body: t('onboarding.step1Body'),
    },
    {
      icon: <Scale className="w-6 h-6 text-[#2563EB]" />,
      title: t('onboarding.step2Title'),
      body: t('onboarding.step2Body'),
    },
    {
      icon: <Video className="w-6 h-6 text-emerald-600" />,
      title: t('onboarding.step3Title'),
      body: t('onboarding.step3Body'),
    },
    {
      icon: <Pill className="w-6 h-6 text-violet-600" />,
      title: t('onboarding.step4Title'),
      body: t('onboarding.step4Body'),
    },
    {
      icon: <Ambulance className="w-6 h-6 text-red-600" />,
      title: t('onboarding.step5Title'),
      body: t('onboarding.step5Body'),
    },
  ];

  if (!open) return null;

  const current = steps[step];
  const isLast = step === steps.length - 1;
  const activeLang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[90] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden text-left">
        {/* Top bar */}
        <div className="px-5 pt-4 pb-3 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#64748B]">
            {t('onboarding.stepCount', { current: step + 1, total: steps.length })}
          </span>
          <div className="flex items-center gap-2">
            <ReadAloudButton
              compact
              text={`${current.title}. ${current.body}`}
            />
            <button
              type="button"
              onClick={handleClose}
              aria-label={t('onboarding.skip')}
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] border-0 bg-transparent cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center">
            {current.icon}
          </div>

          <div className="space-y-1.5">
            <h2 id="onboarding-title" className="text-[18px] font-bold text-[#0F172A] leading-snug">
              {current.title}
            </h2>
            <p className="text-[13.5px] text-[#334155] leading-relaxed">
              {current.body}
            </p>
          </div>

          {step === 0 && (
            <div className="pt-1 space-y-1.5">
              <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B] block">
                {t('onboarding.chooseLanguage')}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => i18n.changeLanguage(lang.code)}
                    className={`py-2 px-2 rounded-lg text-[12.5px] font-medium border cursor-pointer transition-colors ${
                      activeLang === lang.code
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step dots */}
          <div className="flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
            {steps.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-[#FF5C00]' : 'w-1.5 bg-[#CBD5E1]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E5E7EB] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="text-[13px] font-medium text-[#475569] hover:text-[#0F172A] bg-transparent border-0 cursor-pointer px-1 py-1"
          >
            {t('onboarding.skip')}
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setStep((s) => s - 1);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[#0F172A] text-[13px] font-medium cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('onboarding.back')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                if (isLast) handleClose();
                else setStep((s) => s + 1);
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[13px] font-semibold border-0 cursor-pointer"
            >
              <span>{isLast ? t('onboarding.done') : t('onboarding.next')}</span>
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
