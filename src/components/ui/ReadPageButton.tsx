import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Square } from 'lucide-react';
import { isTtsSupported, speakText, stopSpeaking } from '../../lib/tts';

function extractReadablePageText(): string {
  if (typeof document === 'undefined') return '';
  const root = document.querySelector('main') || document.body;
  const clone = root.cloneNode(true) as HTMLElement;

  // Remove non-content elements so speech is clean and natural
  clone
    .querySelectorAll('script, style, svg, noscript, [aria-hidden="true"], input, select, textarea')
    .forEach((el) => el.remove());

  const raw = (clone.innerText || clone.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();

  // Keep utterance within browser speechSynthesis safe length
  return raw.slice(0, 4000);
}

interface ReadPageButtonProps {
  className?: string;
  fullWidth?: boolean;
}

export const ReadPageButton: React.FC<ReadPageButtonProps> = ({
  className = '',
  fullWidth = false,
}) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [reading, setReading] = useState(false);

  // Stop reading if route changes or component unmounts
  useEffect(() => {
    stopSpeaking();
    setReading(false);
    return () => {
      stopSpeaking();
    };
  }, [location.pathname]);

  if (!isTtsSupported()) return null;

  const handleToggle = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const text = extractReadablePageText();
    if (!text) return;
    setReading(true);
    const started = speakText(text, i18n.resolvedLanguage || i18n.language || 'en', () => {
      setReading(false);
    });
    if (!started) setReading(false);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={reading}
      aria-label={reading ? t('tts.stopReading') : t('tts.readPageAria')}
      title={reading ? t('tts.stopReading') : t('tts.readPage')}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
        fullWidth ? 'w-full py-2 px-3 text-[13px]' : 'h-8 px-2.5'
      } ${
        reading
          ? 'bg-[#0F172A] text-white border-[#0F172A]'
          : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
      } ${className}`}
    >
      {reading ? (
        <Square className="w-3 h-3 fill-current shrink-0" />
      ) : (
        <BookOpen className="w-3.5 h-3.5 text-[#FF5C00] shrink-0" />
      )}
      <span>{reading ? t('tts.stopReading') : t('tts.readPage')}</span>
    </button>
  );
};
