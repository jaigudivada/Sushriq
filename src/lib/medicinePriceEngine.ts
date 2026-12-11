import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firestoreDb, firebaseAuth } from './firebaseAuth';
import { MEDICINE_PRICE_DATABASE, MedicinePriceRecord } from './healthcareSolutionsData';

const CACHE_KEY = 'sushriq_medicine_prices_24h';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export interface DailyMedicineCatalogState {
  cycleDate: string;
  updatedAt: string;
  nextRefreshAt: number;
  source: 'ai_gemini' | 'ai_groq' | 'deterministic_24h';
  medicines: MedicinePriceRecord[];
}

function getUtcDateKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function getNextUtcMidnightMs(now = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
}

/**
 * Deterministic hash in [0, 1) seeded by string so all devices see identical
 * 24-hour fallback prices when no external AI key is active.
 */
function seededUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Enforces strict invariants so no AI output can ever produce NaN, negative prices,
 * prices above statutory MRP, or mismatched discount percentages.
 */
export function sanitizeMedicineCatalog(
  candidate: MedicinePriceRecord[],
  baseline: MedicinePriceRecord[]
): MedicinePriceRecord[] {
  return baseline.map((base) => {
    const match = candidate.find((c) => c && c.id === base.id);
    const mrp = base.mrpMaxRetailINR;

    const pharmacyPrices = base.pharmacyPrices.map((basePharm, idx) => {
      const candPharm = match?.pharmacyPrices?.[idx];
      const rawPrice = Number(candPharm?.priceINR);
      // Keep Jan Aushadhi strictly at its statutory low rate; clamp retail chains to [1, mrp]
      const isJanAushadhi = basePharm.pharmacyName.toLowerCase().includes('jan aushadhi');
      const validPrice =
        !isJanAushadhi && Number.isFinite(rawPrice) && rawPrice > 0
          ? Math.min(mrp, Math.max(Math.round(basePharm.priceINR * 0.7), Math.round(rawPrice * 100) / 100))
          : basePharm.priceINR;

      const clampedPrice = Number(Math.min(mrp, Math.max(1, validPrice)).toFixed(2));
      const discountPercent = Math.max(0, Math.round(((mrp - clampedPrice) / mrp) * 100));

      return {
        ...basePharm,
        priceINR: clampedPrice,
        discountPercent,
        inStock: typeof candPharm?.inStock === 'boolean' ? candPharm.inStock : basePharm.inStock,
      };
    });

    const nearbyPharmacies = base.nearbyPharmacies.map((baseStore, idx) => {
      const candStore = match?.nearbyPharmacies?.[idx];
      const rawPrice = Number(candStore?.priceINR);
      const validPrice =
        Number.isFinite(rawPrice) && rawPrice > 0
          ? Math.min(mrp, Math.max(Math.round(baseStore.priceINR * 0.75), Math.round(rawPrice * 100) / 100))
          : baseStore.priceINR;

      return {
        ...baseStore,
        priceINR: Number(Math.min(mrp, Math.max(1, validPrice)).toFixed(2)),
      };
    });

    return {
      ...base,
      pharmacyPrices,
      nearbyPharmacies,
    };
  });
}

function buildDeterministic24hPrices(cycleDate: string): MedicinePriceRecord[] {
  return MEDICINE_PRICE_DATABASE.map((med) => {
    const mrp = med.mrpMaxRetailINR;
    const pharmacyPrices = med.pharmacyPrices.map((p) => {
      if (p.pharmacyName.toLowerCase().includes('jan aushadhi')) {
        return p;
      }
      const deltaUnit = seededUnit(`${cycleDate}:${med.id}:${p.pharmacyName}`);
      // Realistic +/- 6% daily pharmacy market fluctuation, strictly <= MRP
      const factor = 0.94 + deltaUnit * 0.12;
      const nextPrice = Number(Math.min(mrp, Math.max(1, p.priceINR * factor)).toFixed(2));
      const discountPercent = Math.max(0, Math.round(((mrp - nextPrice) / mrp) * 100));
      return { ...p, priceINR: nextPrice, discountPercent };
    });

    const nearbyPharmacies = med.nearbyPharmacies.map((s) => {
      const deltaUnit = seededUnit(`${cycleDate}:${med.id}:${s.name}`);
      const factor = 0.95 + deltaUnit * 0.10;
      const nextPrice = Number(Math.min(mrp, Math.max(1, s.priceINR * factor)).toFixed(2));
      return { ...s, priceINR: nextPrice };
    });

    return { ...med, pharmacyPrices, nearbyPharmacies };
  });
}

async function generateAiPrices(
  cycleDate: string
): Promise<{ medicines: MedicinePriceRecord[]; source: 'ai_gemini' | 'ai_groq' } | null> {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const groqKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!geminiKey && !groqKey) return null;

  const compactInput = MEDICINE_PRICE_DATABASE.map((m) => ({
    id: m.id,
    brandName: m.brandName,
    mrpMaxRetailINR: m.mrpMaxRetailINR,
    pharmacyPrices: m.pharmacyPrices.map((p) => ({
      pharmacyName: p.pharmacyName,
      priceINR: p.priceINR,
    })),
    nearbyPharmacies: m.nearbyPharmacies.map((s) => ({
      name: s.name,
      priceINR: s.priceINR,
    })),
  }));

  const prompt = `Update daily retail pharmacy prices for date ${cycleDate}.
Rules:
1. Return ONLY a valid JSON array matching the exact input IDs.
2. Adjust retail pharmacy prices realistically by +/- 1% to 7% for daily market shifts, NEVER exceeding mrpMaxRetailINR and NEVER below 50% of current price.
3. Keep "PM Jan Aushadhi" prices unchanged.
Input:\n${JSON.stringify(compactInput)}`;

  try {
    let rawText = '';
    let source: 'ai_gemini' | 'ai_groq' = 'ai_gemini';

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
          }),
        }
      );
      const data = await res.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      source = 'ai_gemini';
    } else if (groqKey) {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.4,
        }),
      });
      const data = await res.json();
      rawText = data?.choices?.[0]?.message?.content || '';
      source = 'ai_groq';
    }

    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return null;

    return {
      medicines: sanitizeMedicineCatalog(parsed, MEDICINE_PRICE_DATABASE),
      source,
    };
  } catch (err) {
    console.warn('[MedicinePriceEngine] AI refresh failed, using deterministic 24h fallback:', err);
    return null;
  }
}

function readLocalCache(): DailyMedicineCatalogState | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyMedicineCatalogState;
    if (!parsed?.cycleDate || !Array.isArray(parsed?.medicines)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(state: DailyMedicineCatalogState): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

/**
 * Loads the current 24-hour medicine catalog. Automatically refreshes once every 24h
 * (at UTC midnight / 24h expiry), syncing with Cloud Firestore when signed in.
 */
export async function getDailyMedicineCatalog(forceRefresh = false): Promise<DailyMedicineCatalogState> {
  const now = Date.now();
  const todayCycle = getUtcDateKey(now);

  // 1. Check local cache first if still within today's 24h cycle
  if (!forceRefresh) {
    const cached = readLocalCache();
    if (cached && cached.cycleDate === todayCycle && now < cached.nextRefreshAt) {
      return cached;
    }
  }

  // 2. Check Cloud Firestore if signed in (shared across all devices)
  if (!forceRefresh && firebaseAuth.currentUser) {
    try {
      const snap = await getDoc(doc(firestoreDb, 'medicine_catalog', 'daily'));
      if (snap.exists()) {
        const cloudData = snap.data() as DailyMedicineCatalogState;
        if (cloudData.cycleDate === todayCycle && now < cloudData.nextRefreshAt && Array.isArray(cloudData.medicines)) {
          const sanitized: DailyMedicineCatalogState = {
            ...cloudData,
            medicines: sanitizeMedicineCatalog(cloudData.medicines, MEDICINE_PRICE_DATABASE),
          };
          writeLocalCache(sanitized);
          return sanitized;
        }
      }
    } catch {
      // fall through to refresh
    }
  }

  // 3. Generate fresh 24h prices via AI (or deterministic 24h model if no API key)
  const aiResult = await generateAiPrices(todayCycle);
  const nextState: DailyMedicineCatalogState = {
    cycleDate: todayCycle,
    updatedAt: new Date(now).toISOString(),
    nextRefreshAt: Math.min(now + TWENTY_FOUR_HOURS_MS, getNextUtcMidnightMs(now)),
    source: aiResult ? aiResult.source : 'deterministic_24h',
    medicines: aiResult ? aiResult.medicines : buildDeterministic24hPrices(todayCycle),
  };

  writeLocalCache(nextState);

  if (firebaseAuth.currentUser) {
    try {
      await setDoc(doc(firestoreDb, 'medicine_catalog', 'daily'), nextState);
    } catch {
      // non-fatal if rules restrict write
    }
  }

  return nextState;
}
