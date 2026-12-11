import i18n from './index';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

export function getIntlLocale(lng?: string): string {
  const code = (lng || i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  return LOCALE_MAP[code] || 'en-IN';
}

export function formatCurrency(amount: number, lng?: string): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(getIntlLocale(lng), {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(num: number, lng?: string): string {
  const value = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat(getIntlLocale(lng)).format(value);
}

export function formatDate(
  dateInput: string | number | Date | null | undefined,
  lng?: string,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat(getIntlLocale(lng), options).format(d);
}

export function formatDateTime(
  dateInput: string | number | Date | null | undefined,
  lng?: string
): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat(getIntlLocale(lng), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
