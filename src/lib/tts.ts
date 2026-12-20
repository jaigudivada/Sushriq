const LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

const VOICE_PREF_KEY = 'sushriq_voice_alerts_enabled';

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isVoiceAlertsEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  const saved = window.localStorage.getItem(VOICE_PREF_KEY);
  return saved === null ? true : saved === '1';
}

export function setVoiceAlertsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(VOICE_PREF_KEY, enabled ? '1' : '0');
    window.dispatchEvent(new Event('sushriq-voice-pref'));
    if (!enabled) stopSpeaking();
  } catch {
    // ignore
  }
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(
  text: string,
  langCode = 'en',
  onEnd?: () => void
): boolean {
  if (!isTtsSupported()) return false;
  const clean = String(text || '').trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(clean);
    const shortLang = (langCode || 'en').split('-')[0].toLowerCase();
    const targetLocale = LOCALE_MAP[shortLang] || 'en-IN';
    utterance.lang = targetLocale;
    utterance.rate = 0.92;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices() || [];
    const exactMatch = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(shortLang));
    if (exactMatch) utterance.voice = exactMatch;
    else if (prefixMatch) utterance.voice = prefixMatch;

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

/**
 * Automatically speaks an important result or alert in the selected language
 * when voice alerts are enabled (default: enabled).
 */
export function announceAlert(text: string, langCode = 'en'): boolean {
  if (!isVoiceAlertsEnabled()) return false;
  return speakText(text, langCode);
}
