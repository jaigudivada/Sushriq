export interface NppaCeilingRow {
  formulation: string;
  salt_composition: string;
  strength: string;
  dosage_form: string;
  unit: string;
  ceiling_price: number;
  order_notification: string;
  effective_date: string;
  source_name: string;
  source_url: string;
  version: string;
  license: string;
}

export interface CghsPmjayRateRow {
  procedure_name: string;
  code: string;
  rate: number;
  scheme: 'CGHS' | 'PM-JAY';
  tier_or_nabh_status: string;
  version: string;
  effective_date: string;
  source_name: string;
  source_url: string;
  license: string;
}

export interface BrandSaltRow {
  brand_name: string;
  manufacturer: string;
  salt_composition: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  mrp: number;
  effective_date: string;
  source_name: string;
  source_url: string;
  version: string;
  license: string;
}

export interface JanAushadhiRow {
  product_name: string;
  salt_composition: string;
  strength: string;
  dosage_form: string;
  pack_size: string;
  price_mrp: number;
  product_code: string;
  effective_date: string;
  source_name: string;
  source_url: string;
  version: string;
  license: string;
}

export interface InteractionRow {
  drugA_salt: string;
  drugB_salt: string;
  severity: 'major' | 'moderate' | 'minor';
  effect: string;
  recommendation: string;
  source: string;
  source_url: string;
  version: string;
  license: string;
}

export interface EvaluationSummary {
  status: 'MEASURED' | 'NOT_MEASURED';
  measuredAt: string | null;
  targetPct: number;
  accuracyPct: number | null;
  passed: boolean | null;
  totalItems: number;
  correctItems: number;
  reason?: string;
}

export interface ReferenceStatusResponse {
  counts: {
    nppaCeilingPrices: number;
    cghsPmjayRates: number;
    brandSaltMap: number;
    janAushadhiProducts: number;
    interactions: number;
  };
  gaps: string[];
  sources: Array<{
    dataset: string;
    rowCount: number;
    sourceNames: string[];
    versions: string[];
    latestEffectiveDate: string | null;
    status: 'loaded' | 'missing' | 'below_minimum';
    minimumRequired?: number;
  }>;
  evaluations: {
    bills: EvaluationSummary;
    substitution: EvaluationSummary;
  };
}
