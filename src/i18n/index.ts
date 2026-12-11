import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import te from './locales/te.json';
import hi from './locales/hi.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'EN', nativeName: 'English' },
  { code: 'te', label: 'తె', nativeName: 'తెలుగు' },
  { code: 'hi', label: 'हि', nativeName: 'हिन्दी' },
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

function applyDocumentLocaleMetadata(lng: string) {
  if (typeof document === 'undefined') return;
  const normalized = (lng || 'en').split('-')[0];
  document.documentElement.lang = normalized;
  const title = i18n.t('meta.title');
  if (title && title !== 'meta.title') {
    document.title = title;
  }
  const desc = i18n.t('meta.description');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && desc && desc !== 'meta.description') {
    metaDesc.setAttribute('content', desc);
  }
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      te: { translation: te },
      hi: { translation: hi },
    },
    supportedLngs: ['en', 'te', 'hi'],
    fallbackLng: 'en',
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: 'sushriq_lang',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  })
  .then(() => {
    applyDocumentLocaleMetadata(i18n.resolvedLanguage || i18n.language);
  });

i18n.on('languageChanged', (lng) => {
  applyDocumentLocaleMetadata(lng);
});

export default i18n;
