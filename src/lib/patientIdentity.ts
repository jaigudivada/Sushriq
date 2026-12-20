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

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeMobile10(raw: string): string {
  const s = String(raw || '').trim();
  const withoutPlus91 = s.startsWith('+91') ? s.slice(3) : s;
  const digits = withoutPlus91.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits.slice(0, 10);
}

export function isValidMobile10(raw: string): boolean {
  return /^\d{10}$/.test(String(raw || '').trim());
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_REGEX.test(String(raw || '').trim());
}

export function generateUniqueOpNumber(existingOpNumbers: Iterable<string>): string {
  const year = new Date().getFullYear();
  const prefix = `OP-${year}-`;
  const existing = new Set<string>();
  let maxSeq = 1000;

  for (const raw of existingOpNumbers) {
    const upper = String(raw || '').trim().toUpperCase();
    if (!upper) continue;
    existing.add(upper);
    if (upper.startsWith(prefix)) {
      const tail = upper.slice(prefix.length);
      if (/^\d+$/.test(tail)) {
        const num = parseInt(tail, 10);
        if (num > maxSeq) maxSeq = num;
      }
    }
  }

  let seq = maxSeq + 1;
  let candidate = `${prefix}${seq.toString().padStart(4, '0')}`;
  while (existing.has(candidate.toUpperCase())) {
    seq += 1;
    candidate = `${prefix}${seq.toString().padStart(4, '0')}`;
  }
  return candidate;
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
