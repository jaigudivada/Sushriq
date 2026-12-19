export const DUPLICATE_PATIENT_ERROR =
  'This ABHA/mobile is already registered to an existing patient.';

export function normalizeLookupInput(raw: string): string {
  return String(raw || '').trim().replace(/[\s-]+/g, '');
}

export function normalizeAbha(raw: string): string {
  return normalizeLookupInput(raw).toLowerCase();
}

export function normalizePhone10(raw: string): string {
  const s = String(raw || '').trim();
  if (!s || /[a-z]/i.test(s)) return '';
  const digits = s.replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
}

export function isAbhaLike(raw: string): boolean {
  const compact = normalizeLookupInput(raw).toUpperCase();
  return compact.startsWith('ABHA') || /[A-Z]/.test(compact);
}

export function formatAbhaInput(raw: string): string {
  const trimmed = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!trimmed) return '';
  const compact = trimmed.replace(/-/g, '');
  const match = compact.match(/^ABHA(\d{4})(\d{4})(\d{4})$/);
  if (match) {
    return `ABHA-${match[1]}-${match[2]}-${match[3]}`;
  }
  return trimmed;
}

export function formatIndianPhone(phone10: string): string {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return String(phone10 || '').trim();
  return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
}

export function generateUniqueAbha(existingNormalizedSet: Set<string>): string {
  const year = new Date().getFullYear();
  for (let i = 0; i < 100; i++) {
    const part1 = Math.floor(1000 + Math.random() * 9000);
    const part2 = Math.floor(1000 + Math.random() * 9000);
    const candidate = `ABHA-${year}-${part1}-${part2}`;
    if (!existingNormalizedSet.has(normalizeAbha(candidate))) {
      existingNormalizedSet.add(normalizeAbha(candidate));
      return candidate;
    }
  }
  const fallback = `ABHA-${year}-${Date.now().toString().slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;
  existingNormalizedSet.add(normalizeAbha(fallback));
  return fallback;
}
