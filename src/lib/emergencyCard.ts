import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firebaseAuth, firestoreDb } from './firebaseAuth';

export interface EmergencyAllergy {
  allergen: string;
  severity?: string;
  reaction?: string;
}

export interface EmergencyCardData {
  token: string;
  patientId: string;
  name: string;
  age?: number;
  gender?: string;
  bloodGroup: string;
  universalHealthId: string;
  allergies: EmergencyAllergy[];
  chronicConditions: string[];
  implantedDevices: string[];
  emergencyContact?: {
    name?: string;
    phone?: string;
    relation?: string;
  };
  updatedAt: string;
}

const LOCAL_STORAGE_PREFIX = 'sushriq_emergency_card_';

function sanitizeToken(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 96);
}

/**
 * Deterministic token per patient so the printed/saved emergency QR stays valid
 * and automatically updates its stored snapshot on every login / sign-in.
 */
export function getEmergencyTokenForPatient(patientOrUserId: string): string {
  return `em-${sanitizeToken(patientOrUserId)}`;
}

function normalizeAllergies(raw: any): EmergencyAllergy[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') {
        const clean = item.trim();
        return clean ? { allergen: clean } : null;
      }
      if (item && typeof item === 'object' && item.allergen) {
        return {
          allergen: String(item.allergen).trim(),
          ...(item.severity ? { severity: String(item.severity).trim() } : {}),
          ...(item.reaction ? { reaction: String(item.reaction).trim() } : {}),
        };
      }
      return null;
    })
    .filter((x): x is EmergencyAllergy => Boolean(x));
}

export function buildEmergencyCardData(patient: any, fallbackUser?: any): EmergencyCardData {
  const patientId = String(patient?.id || patient?.userId || patient?.user_id || fallbackUser?.id || 'patient');
  const token = getEmergencyTokenForPatient(patientId);
  const emergencyContactRaw = patient?.emergencyContact || {
    name: patient?.emergency_contact_name,
    phone: patient?.emergency_contact_phone,
    relation: patient?.emergency_contact_relation,
  };

  return {
    token,
    patientId,
    name: String(patient?.name || fallbackUser?.name || 'Patient').trim(),
    ...(patient?.age !== undefined && patient?.age !== null ? { age: Number(patient.age) } : {}),
    ...(patient?.gender ? { gender: String(patient.gender) } : {}),
    bloodGroup: String(patient?.bloodGroup || patient?.blood_group || 'Unknown').trim(),
    universalHealthId: String(
      patient?.universalHealthId || patient?.universal_health_id || ''
    ).trim(),
    allergies: normalizeAllergies(patient?.allergies),
    chronicConditions: Array.isArray(patient?.chronicConditions || patient?.chronic_conditions)
      ? (patient?.chronicConditions || patient?.chronic_conditions).map((s: any) => String(s)).filter(Boolean)
      : [],
    implantedDevices: Array.isArray(patient?.implantedDevices || patient?.implanted_devices)
      ? (patient?.implantedDevices || patient?.implanted_devices).map((s: any) => String(s)).filter(Boolean)
      : [],
    ...(emergencyContactRaw?.name || emergencyContactRaw?.phone
      ? {
          emergencyContact: {
            ...(emergencyContactRaw.name ? { name: String(emergencyContactRaw.name) } : {}),
            ...(emergencyContactRaw.phone ? { phone: String(emergencyContactRaw.phone) } : {}),
            ...(emergencyContactRaw.relation ? { relation: String(emergencyContactRaw.relation) } : {}),
          },
        }
      : {}),
    updatedAt: new Date().toISOString(),
  };
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Builds readable plain-text emergency details + public link for the QR code.
 * Any phone camera or QR scanner immediately displays the patient's critical info
 * (blood group, allergies, conditions, emergency contact) as text, plus the link.
 */
export function buildEmergencyQrText(card: EmergencyCardData, origin?: string): string {
  const baseOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://sushriq.vercel.app');
  const shortUrl = `${baseOrigin}/emergency/${encodeURIComponent(card.token)}`;
  const lines: string[] = [
    'SUSHRIQ EMERGENCY MEDICAL CARD',
    `Name: ${card.name}`,
  ];

  if (card.age !== undefined || card.gender) {
    lines.push(
      `Age/Sex: ${[card.age !== undefined ? `${card.age} yrs` : '', card.gender || '']
        .filter(Boolean)
        .join(' / ')}`
    );
  }

  lines.push(`Blood Group: ${card.bloodGroup || 'Unknown'}`);

  if (card.universalHealthId) {
    lines.push(`ABHA: ${card.universalHealthId}`);
  }

  const allergyText = card.allergies.length
    ? card.allergies
        .slice(0, 6)
        .map((a) => (a.severity ? `${a.allergen} (${a.severity})` : a.allergen))
        .join(', ')
    : 'None reported';
  lines.push(`Allergies: ${allergyText}`);

  if (card.chronicConditions.length > 0) {
    lines.push(`Conditions: ${card.chronicConditions.slice(0, 5).join(', ')}`);
  }

  if (card.implantedDevices.length > 0) {
    lines.push(`Implants: ${card.implantedDevices.slice(0, 3).join(', ')}`);
  }

  if (card.emergencyContact?.phone || card.emergencyContact?.name) {
    const iceParts = [
      card.emergencyContact.name || '',
      card.emergencyContact.relation ? `(${card.emergencyContact.relation})` : '',
      card.emergencyContact.phone || '',
    ].filter(Boolean);
    lines.push(`Emergency Contact: ${iceParts.join(' ')}`);
  }

  lines.push(`Link: ${shortUrl}`);
  return lines.join('\n');
}

/**
 * Compact URL-hash payload so scanning the link works immediately on ANY device
 * without login even if offline or before Firestore public read rules are deployed.
 */
export function buildEmergencyQrUrl(card: EmergencyCardData, origin?: string): string {
  const baseOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://sushriq.vercel.app');
  const compact = {
    n: card.name,
    b: card.bloodGroup,
    u: card.universalHealthId,
    g: card.gender || '',
    ag: card.age ?? null,
    al: card.allergies.slice(0, 8).map((a) => (a.severity ? `${a.allergen}|${a.severity}` : a.allergen)),
    cc: card.chronicConditions.slice(0, 6),
    id: card.implantedDevices.slice(0, 4),
    ec: card.emergencyContact
      ? [card.emergencyContact.name || '', card.emergencyContact.phone || '', card.emergencyContact.relation || '']
      : null,
    t: card.updatedAt,
  };
  const encoded = utf8ToBase64Url(JSON.stringify(compact));
  return `${baseOrigin}/emergency/${encodeURIComponent(card.token)}#d=${encoded}`;
}

export function decodeEmergencyCardFromHash(token: string, hash: string): EmergencyCardData | null {
  try {
    const cleanHash = String(hash || '').replace(/^#/, '');
    const params = new URLSearchParams(cleanHash);
    const raw = params.get('d');
    if (!raw) return null;
    const c = JSON.parse(base64UrlToUtf8(raw));
    if (!c || typeof c !== 'object') return null;

    const allergies: EmergencyAllergy[] = Array.isArray(c.al)
      ? c.al.map((entry: string) => {
          const [allergen, severity] = String(entry).split('|');
          return severity ? { allergen, severity } : { allergen };
        })
      : [];

    return {
      token,
      patientId: token.replace(/^em-/, ''),
      name: String(c.n || 'Patient'),
      ...(typeof c.ag === 'number' ? { age: c.ag } : {}),
      ...(c.g ? { gender: String(c.g) } : {}),
      bloodGroup: String(c.b || 'Unknown'),
      universalHealthId: String(c.u || ''),
      allergies,
      chronicConditions: Array.isArray(c.cc) ? c.cc.map(String) : [],
      implantedDevices: Array.isArray(c.id) ? c.id.map(String) : [],
      ...(Array.isArray(c.ec) && (c.ec[0] || c.ec[1])
        ? {
            emergencyContact: {
              ...(c.ec[0] ? { name: String(c.ec[0]) } : {}),
              ...(c.ec[1] ? { phone: String(c.ec[1]) } : {}),
              ...(c.ec[2] ? { relation: String(c.ec[2]) } : {}),
            },
          }
        : {}),
      updatedAt: String(c.t || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function getStoredEmergencyCardLocal(token: string): EmergencyCardData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${sanitizeToken(token)}`);
    return raw ? (JSON.parse(raw) as EmergencyCardData) : null;
  } catch {
    return null;
  }
}

/**
 * Automatically stores/refreshes the patient's Emergency QR snapshot in localStorage
 * and Cloud Firestore (`emergency_cards/{token}`). Safe to call on every login / sign-in.
 */
export async function syncEmergencyCard(
  patient: any,
  fallbackUser?: any
): Promise<EmergencyCardData | null> {
  if (!patient && !fallbackUser) return null;
  const card = buildEmergencyCardData(patient, fallbackUser);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${card.token}`, JSON.stringify(card));
    } catch {
      // ignore storage quota errors
    }
  }

  if (firebaseAuth.currentUser) {
    try {
      await setDoc(doc(firestoreDb, 'emergency_cards', card.token), card, { merge: true });
    } catch {
      // Keep local snapshot & URL hash working even if rules aren't deployed yet
    }
  }

  return card;
}

/**
 * Loads Emergency Card data for public `/emergency/:token` view WITHOUT requiring login.
 * Priority: Firestore public read -> URL hash payload -> localStorage fallback.
 */
export async function loadPublicEmergencyCard(
  token: string,
  hash: string
): Promise<EmergencyCardData | null> {
  const safeToken = sanitizeToken(token);
  try {
    const snap = await getDoc(doc(firestoreDb, 'emergency_cards', safeToken));
    if (snap.exists()) {
      return snap.data() as EmergencyCardData;
    }
  } catch {
    // Public Firestore read may be restricted before rules deploy; fall back to URL hash
  }

  const fromHash = decodeEmergencyCardFromHash(safeToken, hash);
  if (fromHash) return fromHash;

  return getStoredEmergencyCardLocal(safeToken);
}

const SCAN_LOG_STORAGE_KEY = 'sushriq_emergency_scan_logs_v1';

/**
 * Logs every Emergency QR scan to localStorage, Firestore (`emergency_scan_logs`),
 * and the local backend audit log (`/api/patients/emergency/scan`). Non-blocking.
 */
export async function logEmergencyScan(
  token: string,
  patientId?: string,
  source = 'qr_public_view'
): Promise<void> {
  const safeToken = sanitizeToken(token);
  const entry = {
    id: `scan-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    token: safeToken,
    patientId: patientId || safeToken.replace(/^em-/, ''),
    source,
    scannedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(SCAN_LOG_STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(entry);
      window.localStorage.setItem(SCAN_LOG_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
    } catch {
      // ignore storage errors
    }
  }

  try {
    await setDoc(doc(firestoreDb, 'emergency_scan_logs', entry.id), entry);
  } catch {
    // Non-blocking if offline or rules not deployed yet
  }

  if (typeof fetch !== 'undefined') {
    fetch('/api/patients/emergency/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: safeToken,
        patientId: entry.patientId,
        source,
      }),
    }).catch(() => {});
  }
}
