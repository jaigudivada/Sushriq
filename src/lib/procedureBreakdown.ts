import type { ProcedureCostItem } from './healthcareSolutionsData';

export type BreakdownCategory =
  | 'Surgical'
  | 'Stay & ICU'
  | 'Clinical Care'
  | 'Implants & Consumables'
  | 'Meds & Labs';

export interface RoomTypeOption {
  id: string;
  label: string;
  fullName: string;
  badge: string;
  ratePerDay: number;
  description: string;
}

export const ROOM_TYPE_OPTIONS: RoomTypeOption[] = [
  {
    id: 'free-general',
    label: 'Free General Ward',
    fullName: 'Free General Ward (Govt / PM-JAY Eligible)',
    badge: 'Govt / PM-JAY',
    ratePerDay: 0,
    description: 'Zero bed charge under government hospital or eligible beneficiary schemes.',
  },
  {
    id: 'budget-ward',
    label: 'Budget General Ward',
    fullName: 'Budget General Ward (Multi-bed)',
    badge: 'Budget',
    ratePerDay: 500,
    description: 'Essential shared ward care in trust or affordable private hospitals.',
  },
  {
    id: 'economy-semi',
    label: 'Economy Semi-Private',
    fullName: 'Economy Semi-Private (3–4 bed)',
    badge: 'Economy',
    ratePerDay: 1200,
    description: 'Semi-private cabin with basic nursing station access.',
  },
  {
    id: 'standard-shared',
    label: 'Standard Shared / Twin',
    fullName: 'Standard Shared / Twin Sharing',
    badge: 'Standard',
    ratePerDay: 2000,
    description: 'Air-conditioned 2-bed twin sharing room with attendant seating.',
  },
  {
    id: 'single-private',
    label: 'Single Private Room',
    fullName: 'Single Private Room',
    badge: 'Private',
    ratePerDay: 3500,
    description: 'Dedicated private room with en-suite bathroom and TV.',
  },
  {
    id: 'deluxe-suite',
    label: 'Deluxe Suite',
    fullName: 'Deluxe Suite / Executive Room',
    badge: 'Suite',
    ratePerDay: 6000,
    description: 'Spacious suite with lounge area and dedicated attendant bed.',
  },
];

export const DEFAULT_ROOM_ID = 'standard-shared';

export const ROOM_BUDGET_FILTERS: Array<{ id: string; label: string; maxRate: number | null }> = [
  { id: 'all', label: 'All budgets', maxRate: null },
  { id: 'free', label: 'Free (₹0)', maxRate: 0 },
  { id: 'le-500', label: '≤ ₹500/day', maxRate: 500 },
  { id: 'le-1500', label: '≤ ₹1,500/day', maxRate: 1500 },
  { id: 'le-2500', label: '≤ ₹2,500/day', maxRate: 2500 },
  { id: 'le-4000', label: '≤ ₹4,000/day', maxRate: 4000 },
];

export const BREAKDOWN_CATEGORIES: Array<'All' | BreakdownCategory> = [
  'All',
  'Surgical',
  'Stay & ICU',
  'Clinical Care',
  'Implants & Consumables',
  'Meds & Labs',
];

export interface DetailedBreakdownRow {
  id: string;
  label: string;
  category: BreakdownCategory;
  amount: number;
  note?: string;
  detail?: string;
  isRoomRent?: boolean;
}

function splitExact(total: number, weights: number[]): number[] {
  if (total <= 0) return weights.map(() => 0);
  const parts = weights.map((w) => Math.round(total * w));
  const diff = total - parts.reduce((s, n) => s + n, 0);
  if (parts.length > 0) parts[parts.length - 1] += diff;
  return parts;
}

/**
 * Computes billable stay days for room rent calculation.
 * Outpatient imaging (avgStayDays < 0.4) incurs 0 inpatient room days.
 */
export function getBillableStayDays(proc: ProcedureCostItem): number {
  if (proc.breakdown.roomRentPerDay <= 0 || proc.avgStayDays < 0.4) return 0;
  return proc.avgStayDays;
}

/**
 * Expands a procedure's 6 core benchmark buckets into 14 granular, separate
 * hospital charge line items whose sum reconciles exactly to fairBenchmarkINR
 * at the baseline room allocation, and updates room rent dynamically when the
 * user selects a room tier matching their budget.
 */
export function buildDetailedBreakdown(
  proc: ProcedureCostItem,
  selectedRoom?: RoomTypeOption | null
): {
  rows: DetailedBreakdownRow[];
  baseTotal: number;
  adjustedTotal: number;
  stayDays: number;
  selectedRoomRentTotal: number;
  baseRoomRentTotal: number;
  nonRoomSubtotal: number;
} {
  const b = proc.breakdown;
  const [surgeonFee, anesthesiaFee, rmoFee] = splitExact(b.surgeonAndAnesthesia, [0.62, 0.23, 0.15]);
  const [otFee, icuFee, oxygenMonitorFee] = splitExact(b.operatingTheater, [0.62, 0.22, 0.16]);
  const [baseRoomRent, nursingFee] = splitExact(b.roomRentPerDay, [0.75, 0.25]);
  const [consumablesFee, ivBloodFee] = splitExact(b.consumablesAndPPE, [0.68, 0.32]);
  const [postOpMedsFee, diagnosticsFee, preOpAdminFee] = splitExact(b.medsAndDiagnostics, [0.48, 0.34, 0.18]);

  const stayDays = getBillableStayDays(proc);
  const effectiveRoomRent = selectedRoom
    ? Math.round(selectedRoom.ratePerDay * stayDays)
    : baseRoomRent;

  const isDaycare = proc.avgStayDays < 1;

  const rows: DetailedBreakdownRow[] = [
    {
      id: 'surgeon',
      label: isDaycare && proc.avgStayDays < 0.4 ? 'Radiologist / Specialist Reporting Fee' : 'Surgeon & Lead Specialist Fee',
      category: 'Surgical',
      amount: surgeonFee,
      detail: 'Primary operator / specialist consultation',
    },
    {
      id: 'anesthesia',
      label: 'Anesthesia & Anesthesiologist Fee',
      category: 'Surgical',
      amount: anesthesiaFee,
      detail: 'Pre-op evaluation, induction & monitoring',
    },
    {
      id: 'rmo-rounds',
      label: 'RMO / Doctor Rounds & Inpatient Visits',
      category: 'Clinical Care',
      amount: rmoFee,
      detail: 'Daily duty doctor & specialist ward rounds',
    },
    {
      id: 'ot-tech',
      label: isDaycare && proc.avgStayDays < 0.4 ? 'Scanner Suite & Equipment Charge' : 'Operating Theater (OT) & Surgical Tech',
      category: 'Surgical',
      amount: otFee,
      detail: 'OT table, laparoscopy / imaging equipment',
    },
    {
      id: 'icu-fee',
      label: isDaycare ? 'Post-Procedure Observation & Recovery Bay' : 'ICU / Critical Care / Recovery Bed Fee',
      category: 'Stay & ICU',
      amount: icuFee,
      detail: isDaycare ? 'Short-stay monitored recovery unit' : 'Step-down ICU / post-op monitoring bed',
    },
    {
      id: 'oxygen-monitoring',
      label: 'Oxygen, Ventilator & Vital Monitoring',
      category: 'Stay & ICU',
      amount: oxygenMonitorFee,
      detail: 'Central O2, pulse oximetry, ECG telemetry',
    },
    {
      id: 'room-rent',
      label: selectedRoom
        ? `Room Rent (${selectedRoom.label}${stayDays > 0 ? ` × ${stayDays} ${stayDays === 1 ? 'day' : 'days'}` : ''})`
        : 'Inpatient Room Rent Allocation',
      category: 'Stay & ICU',
      amount: effectiveRoomRent,
      note: selectedRoom?.ratePerDay === 0 && stayDays > 0 ? 'Free ward' : undefined,
      detail: selectedRoom
        ? `₹${selectedRoom.ratePerDay.toLocaleString('en-IN')}/day`
        : stayDays > 0
        ? `Baseline across ${stayDays} ${stayDays === 1 ? 'day' : 'days'}`
        : 'Outpatient / no overnight stay',
      isRoomRent: true,
    },
    {
      id: 'nursing',
      label: 'Nursing & Ward Care Charges',
      category: 'Clinical Care',
      amount: nursingFee,
      detail: '24/7 bedside nursing & medication administration',
    },
    {
      id: 'implants',
      label: 'Implants, Stents & Prosthetics',
      category: 'Implants & Consumables',
      amount: b.implantsAndProsthetics,
      note: b.implantsAndProsthetics > 0 ? 'NPPA capped' : undefined,
      detail: b.implantsAndProsthetics > 0 ? 'Statutory ceiling applicable' : 'No implant typically required',
    },
    {
      id: 'consumables',
      label: 'Consumables, Disposables & Surgical PPE',
      category: 'Implants & Consumables',
      amount: consumablesFee,
      detail: 'Sterile drapes, gloves, sutures, dressings',
    },
    {
      id: 'iv-blood',
      label: 'IV Fluids, Syringes & Blood Transfusion Supplies',
      category: 'Implants & Consumables',
      amount: ivBloodFee,
      detail: 'Cannulas, saline/RL, cross-match consumables',
    },
    {
      id: 'post-op-meds',
      label: 'Post-Operative Medications & Pharmacy',
      category: 'Meds & Labs',
      amount: postOpMedsFee,
      detail: 'Antibiotics, analgesics & inpatient drugs',
    },
    {
      id: 'diagnostics',
      label: 'Diagnostics, Pathology & Lab Tests',
      category: 'Meds & Labs',
      amount: diagnosticsFee,
      detail: 'Blood panels, ECG, imaging & biopsy',
    },
    {
      id: 'pre-op-admin',
      label: 'Pre-Op Workup, Registration & Admin Fee',
      category: 'Clinical Care',
      amount: preOpAdminFee,
      detail: 'Admission file, PAC workup & billing admin',
    },
  ];

  const nonRoomSubtotal = rows
    .filter((r) => !r.isRoomRent)
    .reduce((sum, r) => sum + r.amount, 0);

  return {
    rows,
    baseTotal: proc.fairBenchmarkINR,
    adjustedTotal: nonRoomSubtotal + effectiveRoomRent,
    stayDays,
    selectedRoomRentTotal: effectiveRoomRent,
    baseRoomRentTotal: baseRoomRent,
    nonRoomSubtotal,
  };
}
