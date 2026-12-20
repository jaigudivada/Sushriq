import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, HelpCircle, Square, Volume2, VolumeX, SlidersHorizontal } from 'lucide-react';
import {
  isTtsSupported,
  isVoiceAlertsEnabled,
  setVoiceAlertsEnabled,
  speakText,
  stopSpeaking,
} from '../../lib/tts';
import { openOnboardingTour } from '../onboarding/OnboardingModal';

function extractReadablePageText(): string {
  if (typeof document === 'undefined') return '';
  const root = document.querySelector('main') || document.body;
  const clone = root.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('script, style, svg, noscript, [aria-hidden="true"], input, select, textarea')
    .forEach((el) => el.remove());
  return (clone.innerText || clone.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 4000);
}

export const HeaderToolsMenu: React.FC = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(() => isVoiceAlertsEnabled());
  const [reading, setReading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncVoicePref = () => setVoiceOn(isVoiceAlertsEnabled());
    window.addEventListener('sushriq-voice-pref', syncVoicePref);
    return () => window.removeEventListener('sushriq-voice-pref', syncVoicePref);
  }, []);

  useEffect(() => {
    stopSpeaking();
    setReading(false);
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleToggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    setVoiceAlertsEnabled(next);
  };

  const handleToggleReadPage = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      setOpen(false);
      return;
    }
    const text = extractReadablePageText();
    if (!text) return;
    setReading(true);
    setOpen(false);
    const started = speakText(text, i18n.resolvedLanguage || i18n.language || 'en', () => {
      setReading(false);
    });
    if (!started) setReading(false);
  };

  const handleOpenGuide = () => {
    setOpen(false);
    openOnboardingTour();
  };

  const ttsAvailable = isTtsSupported();

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.guide')}
        title={reading ? t('tts.stopReading') : t('nav.guide')}
        className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border cursor-pointer transition-colors ${
          reading
            ? 'bg-[#0F172A] border-[#0F172A] text-white'
            : open
            ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#0F172A]'
            : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
        }`}
      >
        {reading ? (
          <Square className="w-3 h-3 fill-current" />
        ) : (
          <SlidersHorizontal className="w-3.5 h-3.5" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 rounded-xl bg-white border border-[#E5E7EB] shadow-lg p-1.5 z-50 text-left space-y-0.5"
        >
          {ttsAvailable && (
            <button
              type="button"
              role="menuitem"
              onClick={handleToggleReadPage}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] border-0 bg-transparent cursor-pointer"
            >
              {reading ? (
                <Square className="w-3.5 h-3.5 fill-current text-red-600 shrink-0" />
              ) : (
                <BookOpen className="w-4 h-4 text-[#FF5C00] shrink-0" />
              )}
              <span>{reading ? t('tts.stopReading') : t('tts.readPage')}</span>
            </button>
          )}

          {ttsAvailable && (
            <button
              type="button"
              role="menuitem"
              onClick={handleToggleVoice}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] border-0 bg-transparent cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {voiceOn ? (
                  <Volume2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#64748B] shrink-0" />
                )}
                <span>{t('tts.listen')}</span>
              </span>
              <span
                className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${
                  voiceOn ? 'bg-blue-50 text-[#2563EB]' : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {voiceOn ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          <div className="my-1 border-t border-[#F1F5F9]" />

          <button
            type="button"
            role="menuitem"
            onClick={handleOpenGuide}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] border-0 bg-transparent cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span>{t('nav.guide')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
