import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2, VolumeX } from 'lucide-react';
import { isTtsSupported, speakText, stopSpeaking } from '../../lib/tts';

interface ReadAloudButtonProps {
  text: string;
  className?: string;
  compact?: boolean;
  label?: string;
}

export const ReadAloudButton: React.FC<ReadAloudButtonProps> = ({
  text,
  className = '',
  compact = false,
  label,
}) => {
  const { t, i18n } = useTranslation();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  if (!isTtsSupported() || !text.trim()) return null;

  const handleToggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const started = speakText(text, i18n.resolvedLanguage || i18n.language || 'en', () => {
      setSpeaking(false);
    });
    if (!started) {
      setSpeaking(false);
    }
  };

  const displayLabel = speaking
    ? t('tts.stop', { defaultValue: 'Stop' })
    : label || t('tts.listen', { defaultValue: 'Listen' });

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={speaking}
      aria-label={
        speaking
          ? t('tts.stopAria', { defaultValue: 'Stop reading aloud' })
          : t('tts.listenAria', { defaultValue: 'Read aloud in selected language' })
      }
      className={`inline-flex items-center gap-1.5 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
      } ${
        speaking
          ? 'bg-[#0F172A] text-white border-[#0F172A]'
          : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#F8FAFC]'
      } ${className}`}
    >
      {speaking ? (
        <VolumeX className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Volume2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
      )}
      <span>{displayLabel}</span>
    </button>
  );
};
