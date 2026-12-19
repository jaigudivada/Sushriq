import {
  buildStrictFormulationKey,
  computeUnitPrice,
  normalizeDosageForm,
  normalizeItemName,
  normalizeSingleSalt,
  splitSaltComponents,
  splitStrengthComponents,
  stringSimilarity,
} from './referenceCsv.js';
import type { BrandSaltRow, InteractionRow, JanAushadhiRow } from './referenceTypes.js';

export interface PrescribedMedicineInput {
  name: string;
  strength?: string;
  form?: string;
  dosage?: string;
  duration?: string;
  quantityPacks?: number;
}

export interface BrandLookupResult {
  inputName: string;
  status: 'matched' | 'not_in_database';
  matchType: 'exact' | 'fuzzy' | 'none';
  confidence: number;
  brand: BrandSaltRow | null;
}

export interface GenericSubstitutionItem {
  prescribedName: string;
  dosage?: string;
  duration?: string;
  quantityPacks?: number;
  brandStatus: 'matched' | 'not_in_database';
  brandConfidence: number;
  brand: BrandSaltRow | null;
  salts: string[];
  substitutionStatus: 'equivalent_found' | 'no_equivalent_found' | 'brand_not_in_database';
  validationStatus?: 'exact_match' | 'input_mismatch' | 'no_generic' | 'unverified_brand';
  validationMessage?: string | null;
  generic: JanAushadhiRow | null;
  brandUnitPrice: number | null;
  genericUnitPrice: number | null;
  equivalentGenericPackCostInr?: number | null;
  savingsPerUnitInr: number | null;
  savingsPerPackInr: number | null;
  savingsPercent: number | null;
}

export interface InteractionPairResult {
  drugA: string;
  drugB: string;
  status: 'interaction_found' | 'no_known_interaction';
  severity: 'major' | 'moderate' | 'minor' | null;
  effect: string | null;
  recommendation: string | null;
  source: string | null;
  sourceUrl: string | null;
  message: string;
}

export interface PrescriptionAnalysisResult {
  items: GenericSubstitutionItem[];
  interactions: InteractionPairResult[];
  totals: {
    brandTotalInr: number;
    genericTotalInr: number;
    totalSavingsInr: number;
    totalSavingsPercent: number;
    matchedBrandCount: number;
    equivalentFoundCount: number;
    interactionWarningCount: number;
  };
}

export const BRAND_MATCH_THRESHOLD = 0.82;

/**
 * Safely compares a user/OCR-supplied strength hint against the verified
 * reference strength. Allows unitless exact numeric matches (e.g. "400" vs
 * "400mg", "75" vs "75mg") while strictly blocking ANY conflicting unit
 * ("400mcg" vs "400mg") or numeric mismatch ("1000" vs "500mg").
 */
export function strengthHintsMatch(
  userStrengthRaw: string,
  verifiedStrengthRaw: string
): boolean {
  const userParts = splitStrengthComponents(userStrengthRaw).slice().sort();
  const refParts = splitStrengthComponents(verifiedStrengthRaw).slice().sort();
  if (userParts.length === 0) return true;
  if (userParts.length !== refParts.length) return false;

  return userParts.every((up, i) => {
    const rp = refParts[i];
    if (up === rp) return true;
    // Allow unitless exact number match (e.g. "400" == "400mg", "75" == "75mg", "50" == "50mcg")
    if (/^\d+(?:\.\d+)?$/.test(up)) {
      const refNumMatch = rp.match(/^(\d+(?:\.\d+)?)[a-z%/%]+$/i);
      if (refNumMatch) {
        return Number(up) === Number(refNumMatch[1]);
      }
    }
    return false;
  });
}

/**
 * Exact, then fuzzy (threshold >= 0.82) mapping from prescribed brand to salt composition.
 * Unknown brands ALWAYS return status: 'not_in_database' (never guessed).
 */
export function lookupBrandInDatabase(
  inputName: string,
  brands: BrandSaltRow[],
  strengthHint?: string,
  formHint?: string
): BrandLookupResult {
  const normInput = normalizeItemName(inputName);
  if (!normInput || brands.length === 0) {
    return { inputName, status: 'not_in_database', matchType: 'none', confidence: 0, brand: null };
  }

  const normFullHint = normalizeItemName(`${inputName} ${strengthHint || ''} ${formHint || ''}`);

  // 1. Exact brand_name match (prefer strength/form match when multiple variants share a brand name)
  const exactHits = brands.filter((b) => normalizeItemName(b.brand_name) === normInput);
  if (exactHits.length > 0) {
    if (exactHits.length > 1 && (strengthHint || formHint)) {
      const targetKey = buildStrictFormulationKey(
        exactHits[0].salt_composition,
        strengthHint || exactHits[0].strength,
        formHint || exactHits[0].dosage_form
      );
      const refined = exactHits.find(
        (b) => buildStrictFormulationKey(b.salt_composition, b.strength, b.dosage_form) === targetKey
      );
      if (refined) {
        return { inputName, status: 'matched', matchType: 'exact', confidence: 1, brand: refined };
      }
    }
    return { inputName, status: 'matched', matchType: 'exact', confidence: 1, brand: exactHits[0] };
  }

  // 2. Fuzzy match strictly above threshold
  let best: { brand: BrandSaltRow; score: number } | null = null;
  for (const b of brands) {
    const s1 = stringSimilarity(inputName, b.brand_name);
    const s2 = stringSimilarity(normFullHint, `${b.brand_name} ${b.strength} ${b.dosage_form}`);
    const score = Math.max(s1, s2);
    if (score >= BRAND_MATCH_THRESHOLD && (!best || score > best.score)) {
      best = { brand: b, score };
    }
  }

  if (best) {
    return { inputName, status: 'matched', matchType: 'fuzzy', confidence: best.score, brand: best.brand };
  }

  return { inputName, status: 'not_in_database', matchType: 'none', confidence: 0, brand: null };
}

/**
 * STRICT substitution rule:
 * A Jan Aushadhi generic is returned ONLY if salt composition (every component for
 * combinations), exact strength, AND dosage form ALL match identically.
 */
export function findStrictGenericEquivalent(
  brand: BrandSaltRow,
  generics: JanAushadhiRow[]
): JanAushadhiRow | null {
  const brandKey = buildStrictFormulationKey(brand.salt_composition, brand.strength, brand.dosage_form);
  if (!brandKey) return null;

  const exactMatches = generics.filter(
    (g) => buildStrictFormulationKey(g.salt_composition, g.strength, g.dosage_form) === brandKey
  );
  if (exactMatches.length === 0) return null;

  // Choose lowest unit price among exact equivalent generics
  return exactMatches.sort((a, b) => {
    const ua = computeUnitPrice(a.price_mrp, a.pack_size) ?? a.price_mrp;
    const ub = computeUnitPrice(b.price_mrp, b.pack_size) ?? b.price_mrp;
    return ua - ub;
  })[0];
}

/**
 * Bidirectional salt-pair key (A+B == B+A).
 */
export function makeInteractionPairKey(saltA: string, saltB: string): string {
  const a = normalizeSingleSalt(saltA);
  const b = normalizeSingleSalt(saltB);
  return [a, b].sort().join('||');
}

/**
 * Checks EVERY unordered pair of salts in the prescription against interactions.csv
 * in BOTH directions (A+B and B+A). Never calls an unlisted pair "safe".
 */
export function checkSaltInteractions(
  saltList: string[],
  interactions: InteractionRow[]
): InteractionPairResult[] {
  const uniqueSalts = Array.from(
    new Set(saltList.map(normalizeSingleSalt).filter(Boolean))
  ).sort();

  const index = new Map<string, InteractionRow>();
  for (const row of interactions) {
    index.set(makeInteractionPairKey(row.drugA_salt, row.drugB_salt), row);
  }

  const results: InteractionPairResult[] = [];
  for (let i = 0; i < uniqueSalts.length; i++) {
    for (let j = i + 1; j < uniqueSalts.length; j++) {
      const a = uniqueSalts[i];
      const b = uniqueSalts[j];
      const hit = index.get(makeInteractionPairKey(a, b));
      if (hit) {
        results.push({
          drugA: a,
          drugB: b,
          status: 'interaction_found',
          severity: hit.severity,
          effect: hit.effect,
          recommendation: hit.recommendation,
          source: hit.source,
          sourceUrl: hit.source_url,
          message: `${hit.severity.toUpperCase()} interaction between ${a} and ${b}: ${hit.effect}`,
        });
      } else {
        results.push({
          drugA: a,
          drugB: b,
          status: 'no_known_interaction',
          severity: null,
          effect: null,
          recommendation: null,
          source: null,
          sourceUrl: null,
          message: 'No known interaction in our database',
        });
      }
    }
  }
  return results;
}

/**
 * Full deterministic R2 prescription analysis: brand->salt, strict generic match,
 * pack-normalized savings in INR & %, and all-pairs interaction check.
 */
export function analyzePrescription(
  medicines: PrescribedMedicineInput[],
  brands: BrandSaltRow[],
  generics: JanAushadhiRow[],
  interactions: InteractionRow[]
): PrescriptionAnalysisResult {
  const allSalts: string[] = [];
  let brandTotalInr = 0;
  let genericTotalInr = 0;
  let matchedBrandCount = 0;
  let equivalentFoundCount = 0;

  const items: GenericSubstitutionItem[] = medicines.map((med) => {
    const qtyPacks = Math.max(1, Number(med.quantityPacks) || 1);
    const lookup = lookupBrandInDatabase(med.name, brands, med.strength, med.form);

    if (lookup.status !== 'matched' || !lookup.brand) {
      return {
        prescribedName: med.name,
        dosage: med.dosage,
        duration: med.duration,
        quantityPacks: qtyPacks,
        brandStatus: 'not_in_database',
        brandConfidence: 0,
        brand: null,
        salts: [],
        substitutionStatus: 'brand_not_in_database',
        validationStatus: 'unverified_brand',
        validationMessage: 'Brand not found in verified reference database. Cannot suggest a substitution safely.',
        generic: null,
        brandUnitPrice: null,
        genericUnitPrice: null,
        equivalentGenericPackCostInr: null,
        savingsPerUnitInr: null,
        savingsPerPackInr: null,
        savingsPercent: null,
      };
    }

    matchedBrandCount++;
    const brand = lookup.brand;
    const salts = splitSaltComponents(brand.salt_composition);
    allSalts.push(...salts);

    const brandUnitPrice = computeUnitPrice(brand.mrp, brand.pack_size);

    // Safety validation: if user explicitly typed a strength or dosage form, ensure it matches the brand record
    const userFormNorm = med.form?.trim() ? normalizeDosageForm(med.form) : '';
    const brandFormNorm = normalizeDosageForm(brand.dosage_form);

    if (med.strength?.trim() && !strengthHintsMatch(med.strength, brand.strength)) {
      brandTotalInr += brand.mrp * qtyPacks;
      genericTotalInr += brand.mrp * qtyPacks;
      return {
        prescribedName: med.name,
        dosage: med.dosage,
        duration: med.duration,
        quantityPacks: qtyPacks,
        brandStatus: 'matched',
        brandConfidence: lookup.confidence,
        brand,
        salts,
        substitutionStatus: 'no_equivalent_found',
        validationStatus: 'input_mismatch',
        validationMessage: `Entered strength "${med.strength?.trim()}" does not match reference record "${brand.strength}". Substitution blocked for safety.`,
        generic: null,
        brandUnitPrice,
        genericUnitPrice: null,
        equivalentGenericPackCostInr: null,
        savingsPerUnitInr: null,
        savingsPerPackInr: null,
        savingsPercent: null,
      };
    }

    if (userFormNorm && userFormNorm !== brandFormNorm) {
      brandTotalInr += brand.mrp * qtyPacks;
      genericTotalInr += brand.mrp * qtyPacks;
      return {
        prescribedName: med.name,
        dosage: med.dosage,
        duration: med.duration,
        quantityPacks: qtyPacks,
        brandStatus: 'matched',
        brandConfidence: lookup.confidence,
        brand,
        salts,
        substitutionStatus: 'no_equivalent_found',
        validationStatus: 'input_mismatch',
        validationMessage: `Entered dosage form "${med.form?.trim()}" does not match reference record "${brand.dosage_form}". Substitution blocked for safety.`,
        generic: null,
        brandUnitPrice,
        genericUnitPrice: null,
        equivalentGenericPackCostInr: null,
        savingsPerUnitInr: null,
        savingsPerPackInr: null,
        savingsPercent: null,
      };
    }

    const generic = findStrictGenericEquivalent(brand, generics);

    if (!generic) {
      brandTotalInr += brand.mrp * qtyPacks;
      genericTotalInr += brand.mrp * qtyPacks;
      return {
        prescribedName: med.name,
        dosage: med.dosage,
        duration: med.duration,
        quantityPacks: qtyPacks,
        brandStatus: 'matched',
        brandConfidence: lookup.confidence,
        brand,
        salts,
        substitutionStatus: 'no_equivalent_found',
        validationStatus: 'no_generic',
        validationMessage: 'No exact salt + strength + dosage form match found in the PMBJP Jan Aushadhi catalog.',
        generic: null,
        brandUnitPrice,
        genericUnitPrice: null,
        equivalentGenericPackCostInr: null,
        savingsPerUnitInr: null,
        savingsPerPackInr: null,
        savingsPercent: null,
      };
    }

    equivalentFoundCount++;
    const genericUnitPrice = computeUnitPrice(generic.price_mrp, generic.pack_size);

    let savingsPerUnitInr: number | null = null;
    let savingsPerPackInr: number | null = null;
    let savingsPercent: number | null = null;
    let equivalentGenericPackCostInr: number | null = null;

    if (brandUnitPrice !== null && genericUnitPrice !== null) {
      savingsPerUnitInr = Number((brandUnitPrice - genericUnitPrice).toFixed(4));
      const equivalentBrandCost = Number((brand.mrp * qtyPacks).toFixed(2));
      const unitsInBrandPack = brandUnitPrice > 0 ? brand.mrp / brandUnitPrice : 1;
      const equivalentGenericCost = Number((genericUnitPrice * unitsInBrandPack * qtyPacks).toFixed(2));
      equivalentGenericPackCostInr = Number((equivalentGenericCost / qtyPacks).toFixed(2));
      savingsPerPackInr = Number(((equivalentBrandCost - equivalentGenericCost) / qtyPacks).toFixed(2));
      savingsPercent =
        equivalentBrandCost > 0
          ? Number((((equivalentBrandCost - equivalentGenericCost) / equivalentBrandCost) * 100).toFixed(1))
          : 0;
      brandTotalInr += equivalentBrandCost;
      genericTotalInr += equivalentGenericCost;
    }

    return {
      prescribedName: med.name,
      dosage: med.dosage,
      duration: med.duration,
      quantityPacks: qtyPacks,
      brandStatus: 'matched',
      brandConfidence: lookup.confidence,
      brand,
      salts,
      substitutionStatus: 'equivalent_found',
      validationStatus: 'exact_match',
      validationMessage: 'Validated: exact salt composition, strength, and dosage form match.',
      generic,
      brandUnitPrice,
      genericUnitPrice,
      equivalentGenericPackCostInr,
      savingsPerUnitInr,
      savingsPerPackInr,
      savingsPercent,
    };
  });

  const interactionResults = checkSaltInteractions(allSalts, interactions);
  const totalSavingsInr = Number((brandTotalInr - genericTotalInr).toFixed(2));
  const totalSavingsPercent =
    brandTotalInr > 0 ? Number(((totalSavingsInr / brandTotalInr) * 100).toFixed(1)) : 0;

  return {
    items,
    interactions: interactionResults,
    totals: {
      brandTotalInr: Number(brandTotalInr.toFixed(2)),
      genericTotalInr: Number(genericTotalInr.toFixed(2)),
      totalSavingsInr,
      totalSavingsPercent,
      matchedBrandCount,
      equivalentFoundCount,
      interactionWarningCount: interactionResults.filter((i) => i.status === 'interaction_found').length,
    },
  };
}
