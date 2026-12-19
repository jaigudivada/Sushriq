import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { formatDate } from '../../i18n/formatters';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import {
  computeSavings,
  getStatusLabel,
  isPriceStale,
  isValidHttpsUrl,
  type StorePriceEntry,
} from '../../lib/priceVerification';
import collectedPrices from '../../../data/collected-prices.json';
import {
  MEDICINE_PRICE_DATABASE,
  MedicinePriceRecord,
} from '../../lib/healthcareSolutionsData';
import { getDailyMedicineCatalog } from '../../lib/medicinePriceEngine';
import { PrescriptionSubstitutionSection } from '../../components/solutions/PrescriptionSubstitutionSection';
import {
  Search,
  MapPin,
  Phone,
  Building2,
  BadgeCheck,
  ShoppingBasket,
  ArrowUpDown,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';

export default function PharmaComparisonPage() {
  const { t, i18n } = useTranslation();
  const [catalog, setCatalog] = useState<MedicinePriceRecord[]>(MEDICINE_PRICE_DATABASE);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(
    MEDICINE_PRICE_DATABASE[0].id
  );
  const [sortLowestFirst, setSortLowestFirst] = useState(true);
  const [packsPerMonth, setPacksPerMonth] = useState<number>(1);
  const [basketIds, setBasketIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const loadAndSchedule = async (force = false) => {
      try {
        const state = await getDailyMedicineCatalog(force);
        if (!active) return;
        setCatalog(state.medicines);
        setLastUpdated(state.updatedAt);

        const delayMs = Math.max(60_000, state.nextRefreshAt - Date.now() + 1000);
        timer = setTimeout(() => loadAndSchedule(true), Math.min(delayMs, 24 * 60 * 60 * 1000));
      } catch (err) {
        console.warn('Medicine catalog refresh note:', err);
      }
    };

    loadAndSchedule(false);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const selectedMedicine = useMemo(() => {
    return catalog.find((m) => m.id === selectedMedicineId) || catalog[0];
  }, [catalog, selectedMedicineId]);

  const categories = useMemo(() => {
    return ['All', ...new Set(catalog.map((m) => m.category))];
  }, [catalog]);

  const filteredMedicines = useMemo(() => {
    return catalog.filter((med) => {
      const matchSearch =
        med.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        med.genericMolecule.toLowerCase().includes(searchQuery.toLowerCase()) ||
        med.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory = selectedCategory === 'All' || med.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [catalog, searchQuery, selectedCategory]);

  const sortedPharmacyPrices = useMemo(() => {
    const list = [...selectedMedicine.pharmacyPrices];
    if (sortLowestFirst) {
      list.sort((a, b) => a.priceINR - b.priceINR);
    }
    return list;
  }, [selectedMedicine, sortLowestFirst]);

  const lowestPharmacyPrice = useMemo(() => {
    return Math.min(...selectedMedicine.pharmacyPrices.map((p) => p.priceINR));
  }, [selectedMedicine]);

  const generic = selectedMedicine.genericAlternative;
  const genericSavings = computeSavings(
    selectedMedicine.mrpMaxRetailINR,
    generic.janAushadhiPriceINR
  );
  const perPackSavings = genericSavings.amount;
  const monthlySavings = perPackSavings * packsPerMonth;
  const annualSavings = monthlySavings * 12;
  const catalogIsStale = isPriceStale(lastUpdated, 7);

  const isInBasket = basketIds.includes(selectedMedicine.id);
  const toggleBasket = (medId: string) => {
    setBasketIds((prev) =>
      prev.includes(medId) ? prev.filter((id) => id !== medId) : [...prev, medId]
    );
  };

  const basketSummary = useMemo(() => {
    const meds = basketIds
      .map((id) => catalog.find((m) => m.id === id))
      .filter((m): m is MedicinePriceRecord => Boolean(m));

    const mrpTotal = meds.reduce((acc, m) => acc + m.mrpMaxRetailINR, 0);
    const retailBestTotal = meds.reduce((acc, m) => {
      const retailOnly = m.pharmacyPrices.filter((p) => p.type !== 'Government Generic');
      const minRetail =
        retailOnly.length > 0 ? Math.min(...retailOnly.map((p) => p.priceINR)) : m.mrpMaxRetailINR;
      return acc + minRetail;
    }, 0);
    const genericTotal = meds.reduce((acc, m) => acc + m.genericAlternative.janAushadhiPriceINR, 0);
    const savingsTotal = Math.max(0, mrpTotal - genericTotal);
    const savingsPct = mrpTotal > 0 ? Math.round((savingsTotal / mrpTotal) * 100) : 0;

    return { meds, mrpTotal, retailBestTotal, genericTotal, savingsTotal, savingsPct };
  }, [basketIds, catalog]);

  return (
    <PageContainer roleName={t('nav.medicinePrices')}>
      <div className="space-y-8 font-sans text-left">
        {/* Page Header */}
        <div className="space-y-1">
          <PageHeader
            title={t('pharma.title')}
            subtitle={t('pharma.subtitle')}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {lastUpdated ? (
              <p className="text-[12px] text-muted flex flex-wrap items-center gap-2">
                <span>Updated: {formatDate(lastUpdated, i18n.language)}</span>
                {catalogIsStale && (
                  <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium">
                    Stale (&gt;7 days)
                  </span>
                )}
              </p>
            ) : (
              <span />
            )}
            <a
              href="#prescription-generic-checker"
              className="text-[13px] font-semibold text-[#FF5C00] hover:underline"
            >
              Have a prescription? Check PMBJP generics &amp; interactions &rarr;
            </a>
          </div>
        </div>

        {/* Search and Category Filter */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder={t('pharma.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 text-[14px] rounded-lg border border-border bg-canvas text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:overflow-x-auto pb-1">
            <span className="text-[13px] text-muted mr-1 shrink-0">Category:</span>
            {categories.map((cat) => (
              <Chip
                key={cat}
                active={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </Chip>
            ))}
          </div>
        </div>

        {/* 2-Column Split: List | Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Medicine Row List (Col 4, sticky on desktop so no left gap while scrolling) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="text-[13px] text-muted font-medium">
              Prescription catalog ({filteredMedicines.length})
            </div>

            <Card className="divide-y divide-border overflow-hidden">
              {filteredMedicines.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-muted">
                  No medicines match your search.
                </div>
              ) : (
                filteredMedicines.map((med) => {
                  const isSelected = selectedMedicine?.id === med.id;
                  const inBasket = basketIds.includes(med.id);
                  return (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => setSelectedMedicineId(med.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer block border-0 ${
                        isSelected
                          ? 'bg-[#FFF4ED]/70 border-l-2 border-l-[#FF5C00]'
                          : 'bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14px] font-semibold text-ink leading-snug">
                          {med.brandName}
                        </span>
                        <span className="text-[13px] font-semibold text-ink shrink-0 tabular-nums">
                          ₹{med.mrpMaxRetailINR.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted truncate mt-0.5">
                        {med.genericMolecule}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1.5 text-[12px]">
                        <span className="text-emerald-700 font-medium">
                          Generic: ₹{med.genericAlternative.janAushadhiPriceINR.toFixed(2)} (-{Math.round(med.genericAlternative.savingsPercent)}%)
                        </span>
                        {inBasket && (
                          <span className="text-[#FF5C00] font-semibold">In basket</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </Card>

            {/* Prescription Basket Summary Card */}
            {basketSummary.meds.length > 0 && (
              <Card className="p-4 space-y-3 border-[#FFD8C2] bg-[#FFF4ED]/40">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <ShoppingBasket className="w-4 h-4 text-[#FF5C00]" />
                    Prescription Basket ({basketSummary.meds.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setBasketIds([])}
                    className="text-[12px] text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                <div className="divide-y divide-[#E5E7EB] text-[12px]">
                  {basketSummary.meds.map((m) => (
                    <div key={m.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-[#0F172A] truncate">{m.brandName}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-emerald-700 font-semibold">
                          ₹{m.genericAlternative.janAushadhiPriceINR.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${m.brandName}`}
                          onClick={() => toggleBasket(m.id)}
                          className="p-0.5 text-[#64748B] hover:text-red-600 bg-transparent border-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#FFD8C2] space-y-1 text-[12px]">
                  <div className="flex justify-between text-[#334155]">
                    <span>Branded MRP Total</span>
                    <span className="font-mono line-through">₹{basketSummary.mrpTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#334155]">
                    <span>Lowest Retail Chain Total</span>
                    <span className="font-mono">₹{basketSummary.retailBestTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[13px] font-bold text-emerald-700 pt-1">
                    <span>Jan Aushadhi Generic Total</span>
                    <span className="font-mono">₹{basketSummary.genericTotal.toFixed(2)}</span>
                  </div>
                  <div className="text-[12px] text-emerald-800 font-semibold text-right">
                    You save ₹{basketSummary.savingsTotal.toFixed(2)} ({basketSummary.savingsPct}%)
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Right Column: Detail Panel (Col 8) */}
          <div className="lg:col-span-8 space-y-6">
            {(() => {
              const liveRows = ((collectedPrices as { medicines?: Record<string, StorePriceEntry[]> }).medicines?.[selectedMedicine.id] || [])
                .slice()
                .sort((a, b) => a.price - b.price);
              if (liveRows.length === 0) return null;
              return (
                <Card className="p-4 space-y-2.5 border-sky-200 bg-sky-50/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#0F172A]">
                      Live store prices ({liveRows.length})
                    </span>
                    {(collectedPrices as { updatedAt?: string }).updatedAt && (
                      <span className="text-[11px] text-[#475569]">
                        Updated {(collectedPrices as { updatedAt?: string }).updatedAt?.slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-sky-100">
                    {liveRows.map((row, idx) => {
                      const stale = isPriceStale(row.checkedAt, 7);
                      const validUrl = isValidHttpsUrl(row.sourceUrl);
                      return (
                        <div key={`${row.store}-${idx}`} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[13px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[#0F172A]">{row.store}</span>
                            <span className="text-[11px] text-[#475569]">Checked {row.checkedAt.slice(0, 10)}</span>
                            {stale && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Stale (&gt;7 days)
                              </span>
                            )}
                            {validUrl && (
                              <a
                                href={row.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-[#2563EB] hover:underline font-medium"
                              >
                                Verify on store
                              </a>
                            )}
                          </div>
                          <div className="font-mono text-left sm:text-right shrink-0">
                            <span className="font-semibold text-[#0F172A]">₹{row.price.toFixed(2)}</span>
                            <span className="text-[11px] text-[#64748B] ml-2 line-through">MRP ₹{row.mrp.toFixed(2)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })()}
            <Card className="p-5 space-y-6">
              {/* Brand Header + Add to Basket */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-border">
                <div className="space-y-1">
                  <h2 className="text-[20px] font-bold text-ink">
                    {selectedMedicine.brandName}
                  </h2>
                  <p className="text-[13px] text-body">
                    Active Molecule:{' '}
                    <span className="font-semibold text-ink">{selectedMedicine.genericMolecule}</span> ({selectedMedicine.category})
                  </p>
                  <p className="text-[13px] text-muted">
                    Pack: {selectedMedicine.packSize} • Strength: {selectedMedicine.dosage}
                  </p>
                  <div className="pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={isInBasket ? 'outline' : 'primary'}
                      onClick={() => toggleBasket(selectedMedicine.id)}
                      className="inline-flex items-center gap-1.5"
                    >
                      {isInBasket ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Added to basket
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Add to comparison basket
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border bg-surface shrink-0 text-left sm:text-right">
                  <span className="text-[12px] text-muted block">Branded MRP ceiling</span>
                  <span className="text-[20px] font-bold font-mono text-ink block mt-0.5">
                    ₹{selectedMedicine.mrpMaxRetailINR.toFixed(2)}
                  </span>
                  <span className="text-[12px] text-muted block">Statutory upper limit</span>
                </div>
              </div>

              {/* Bioequivalent Generic Substitution Card */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[12px] font-semibold">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      {generic.bioequivalentApproved ? 'Bioequivalent Generic Substitution' : 'Generic Alternative'}
                    </div>
                    <h3 className="text-[16px] font-bold text-[#0F172A] pt-1">
                      {generic.genericName}
                    </h3>
                    <p className="text-[12px] text-[#334155]">
                      {generic.manufacturer} • Ref: <span className="font-mono">{generic.licenseVerification}</span>
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0">
                    <span className="text-[12px] text-emerald-800 font-medium block">
                      Jan Aushadhi price
                    </span>
                    <span className="text-[22px] font-extrabold font-mono text-emerald-800 block leading-tight">
                      ₹{generic.janAushadhiPriceINR.toFixed(2)}
                    </span>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[12px] font-semibold">
                      Save ₹{perPackSavings.toFixed(2)} ({genericSavings.percent.toFixed(1)}%)
                    </span>
                  </div>
                </div>

                {/* Monthly / Annual Chronic Savings Calculator */}
                <div className="pt-3 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#0F172A]">
                    <span className="font-medium">Packs per month:</span>
                    {[1, 2, 3, 4, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPacksPerMonth(n)}
                        className={`w-8 h-7 rounded-md text-[12px] font-semibold border cursor-pointer transition-colors ${
                          packsPerMonth === n
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-[#334155] border-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="text-[13px] text-emerald-900 font-medium flex flex-wrap gap-3">
                    <span>
                      Monthly savings:{' '}
                      <strong className="font-mono">₹{monthlySavings.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</strong>
                    </span>
                    <span>
                      Annual savings:{' '}
                      <strong className="font-mono">₹{annualSavings.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Real-time Pharmacy Comparison Row List */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-ink flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-muted" />
                    Pharmacy retail price comparison
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSortLowestFirst((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#334155] cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    {sortLowestFirst ? 'Lowest price first' : 'Default order'}
                  </button>
                </div>

                <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
                  {sortedPharmacyPrices.map((pharm, i) => {
                    const isBest = pharm.priceINR === lowestPharmacyPrice;
                    const barWidth = Math.max(
                      12,
                      Math.min(100, Math.round((pharm.priceINR / selectedMedicine.mrpMaxRetailINR) * 100))
                    );
                    const savedVsMrp = Math.max(0, selectedMedicine.mrpMaxRetailINR - pharm.priceINR);

                    return (
                      <div
                        key={i}
                        className={`p-3.5 space-y-2 transition-colors ${
                          isBest ? 'bg-emerald-50/40' : 'hover:bg-surface'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-[14px] font-semibold text-ink">
                                {pharm.pharmacyName}
                              </span>
                              {pharm.type && !pharm.pharmacyName.toLowerCase().includes(pharm.type.toLowerCase()) && (
                                <span className="text-[12px] text-muted">
                                  ({pharm.type})
                                </span>
                              )}
                              {isBest && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[12px] font-semibold">
                                  Best price
                                </span>
                              )}
                            </div>
                            <span className="text-[12px] text-muted block">
                              {pharm.deliveryOrPickup} • {pharm.inStock ? 'In stock' : 'Out of stock'}
                              {isValidHttpsUrl((pharm as any).sourceUrl) && (
                                <>
                                  {' • '}
                                  <a
                                    href={(pharm as any).sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#FF5C00] hover:underline font-medium"
                                  >
                                    Verify on store
                                  </a>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="sm:text-right shrink-0">
                            <span className="text-[15px] font-bold text-ink block tabular-nums">
                              ₹{pharm.priceINR.toFixed(2)}
                            </span>
                            {savedVsMrp > 0 ? (
                              <span className="text-[12px] font-medium text-emerald-700">
                                Save ₹{savedVsMrp.toFixed(2)} ({pharm.discountPercent}% off)
                              </span>
                            ) : (
                              <span className="text-[12px] text-muted">Full MRP</span>
                            )}
                          </div>
                        </div>

                        {/* Visual price bar relative to MRP */}
                        <div className="w-full h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isBest ? 'bg-emerald-600' : 'bg-[#FF5C00]/75'}`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Nearby Pharmacies with Contact */}
              <div className="space-y-3">
                <h3 className="text-[14px] font-semibold text-ink flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted" />
                  Nearby pharmacy stock locations
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedMedicine.nearbyPharmacies.map((store, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-lg border border-border bg-canvas flex flex-col justify-between gap-2 hover:bg-surface transition-colors h-full"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[14px] font-medium text-ink block">
                            {store.name}
                          </span>
                          <span className="text-[12px] text-muted block mt-0.5">
                            {store.address}
                          </span>
                        </div>
                        <span className="text-[12px] text-muted shrink-0">
                          {store.distanceKm} km
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-border text-[13px]">
                        <div>
                          <span className="text-[12px] text-muted block">Store rate</span>
                          <span className="font-semibold text-ink">₹{store.priceINR.toFixed(2)}</span>
                        </div>
                        <a
                          href={`tel:${store.phone}`}
                          className="inline-flex items-center gap-1 text-[13px] text-[#FF5C00] hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {store.phone}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* R2: Prescription Generic Substitution & Drug Salt Interaction Checker */}
        <PrescriptionSubstitutionSection />

        <p className="text-[12px] text-[#64748B] text-center pt-1">
          Prices shown are estimates and may vary. Please verify directly with the pharmacy.
        </p>
      </div>
    </PageContainer>
  );
}
