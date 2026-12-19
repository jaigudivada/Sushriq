import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { BillAuditorSection } from '../../components/solutions/BillAuditorSection';
import {
  computePercentDiff,
  type HospitalPriceEntry,
} from '../../lib/priceVerification';
import {
  BREAKDOWN_CATEGORIES,
  DEFAULT_ROOM_ID,
  ROOM_BUDGET_FILTERS,
  ROOM_TYPE_OPTIONS,
  buildDetailedBreakdown,
  type BreakdownCategory,
} from '../../lib/procedureBreakdown';
import collectedPrices from '../../../data/collected-prices.json';
import {
  PROCEDURE_PRICING_DATABASE,
  ProcedureCostItem,
} from '../../lib/healthcareSolutionsData';
import {
  Search,
  Building2,
  FileCheck2,
  BedDouble,
  ArrowUpDown,
  ShieldCheck,
} from 'lucide-react';

type ProcedureSortOption = 'default' | 'price_asc' | 'price_desc' | 'stay_asc';
type BreakdownSortOption = 'default' | 'amount_asc' | 'amount_desc' | 'name_asc';
type HospitalSortOption = 'price_asc' | 'price_desc' | 'name_asc';

export default function ProcedurePricingPage() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [procedureSort, setProcedureSort] = useState<ProcedureSortOption>('default');
  const [selectedProcedure, setSelectedProcedure] = useState<ProcedureCostItem>(
    PROCEDURE_PRICING_DATABASE[0]
  );

  // Room budget filter & selection
  const [roomBudgetFilter, setRoomBudgetFilter] = useState<string>('all');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(DEFAULT_ROOM_ID);

  // Itemized breakdown filter & sort
  const [breakdownCategory, setBreakdownCategory] = useState<'All' | BreakdownCategory>('All');
  const [breakdownSort, setBreakdownSort] = useState<BreakdownSortOption>('default');

  // Hospital comparison filter & sort
  const [hospitalSort, setHospitalSort] = useState<HospitalSortOption>('price_asc');
  const [hospitalCityFilter, setHospitalCityFilter] = useState<string>('All');

  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);

  const selectedRoom = useMemo(
    () => ROOM_TYPE_OPTIONS.find((r) => r.id === selectedRoomId) || ROOM_TYPE_OPTIONS[3],
    [selectedRoomId]
  );

  const visibleRooms = useMemo(() => {
    const f = ROOM_BUDGET_FILTERS.find((b) => b.id === roomBudgetFilter);
    if (!f || f.maxRate === null) return ROOM_TYPE_OPTIONS;
    return ROOM_TYPE_OPTIONS.filter((r) => r.ratePerDay <= f.maxRate!);
  }, [roomBudgetFilter]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(PROCEDURE_PRICING_DATABASE.map((p) => p.category)));
    return ['All', ...cats];
  }, []);

  const filteredProcedures = useMemo(() => {
    const list = PROCEDURE_PRICING_DATABASE.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
    if (procedureSort === 'price_asc') return list.slice().sort((a, b) => a.fairBenchmarkINR - b.fairBenchmarkINR);
    if (procedureSort === 'price_desc') return list.slice().sort((a, b) => b.fairBenchmarkINR - a.fairBenchmarkINR);
    if (procedureSort === 'stay_asc') return list.slice().sort((a, b) => a.avgStayDays - b.avgStayDays);
    return list;
  }, [searchQuery, selectedCategory, procedureSort]);

  const detailedBreakdown = useMemo(
    () => buildDetailedBreakdown(selectedProcedure, selectedRoom),
    [selectedProcedure, selectedRoom]
  );

  const displayedBreakdownRows = useMemo(() => {
    const filtered = detailedBreakdown.rows.filter(
      (r) => breakdownCategory === 'All' || r.category === breakdownCategory
    );
    if (breakdownSort === 'amount_asc') return filtered.slice().sort((a, b) => a.amount - b.amount);
    if (breakdownSort === 'amount_desc') return filtered.slice().sort((a, b) => b.amount - a.amount);
    if (breakdownSort === 'name_asc') return filtered.slice().sort((a, b) => a.label.localeCompare(b.label));
    return filtered;
  }, [detailedBreakdown, breakdownCategory, breakdownSort]);

  const filteredBreakdownSubtotal = useMemo(
    () => displayedBreakdownRows.reduce((s, r) => s + r.amount, 0),
    [displayedBreakdownRows]
  );

  const adjustedCost = detailedBreakdown.adjustedTotal;
  const costDeltaVsBase = adjustedCost - detailedBreakdown.baseTotal;
  const roomTypeMultiplier = useMemo(() => {
    if (detailedBreakdown.baseTotal <= 0) return 1;
    return Number((adjustedCost / detailedBreakdown.baseTotal).toFixed(2));
  }, [adjustedCost, detailedBreakdown.baseTotal]);

  const collectedWebRows = useMemo(
    () =>
      ((collectedPrices as { procedures?: Record<string, HospitalPriceEntry[]> }).procedures?.[
        selectedProcedure.id
      ] || []),
    [selectedProcedure.id]
  );

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    collectedWebRows.forEach((r) => r.city && set.add(r.city));
    selectedProcedure.hospitalTiers.forEach((t) => t.city && set.add(t.city));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [collectedWebRows, selectedProcedure.hospitalTiers]);

  const activeCityFilter = availableCities.includes(hospitalCityFilter) ? hospitalCityFilter : 'All';

  const sortedWebRows = useMemo(() => {
    const rows = collectedWebRows.filter((r) => activeCityFilter === 'All' || r.city === activeCityFilter);
    return rows.slice().sort((a, b) => {
      if (hospitalSort === 'price_desc') return b.price - a.price;
      if (hospitalSort === 'name_asc') return a.hospitalName.localeCompare(b.hospitalName);
      return a.price - b.price;
    });
  }, [collectedWebRows, activeCityFilter, hospitalSort]);

  const sortedTierRows = useMemo(() => {
    const rows = selectedProcedure.hospitalTiers.filter(
      (tier) => activeCityFilter === 'All' || tier.city === activeCityFilter
    );
    return rows.slice().sort((a, b) => {
      if (hospitalSort === 'price_desc') return b.estimatedCost - a.estimatedCost;
      if (hospitalSort === 'name_asc') return a.hospitalName.localeCompare(b.hospitalName);
      return a.estimatedCost - b.estimatedCost;
    });
  }, [selectedProcedure.hospitalTiers, activeCityFilter, hospitalSort]);

  const handleSelectProcedure = (proc: ProcedureCostItem) => {
    setSelectedProcedure(proc);
    setHospitalCityFilter('All');
  };

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    const nextMatch = PROCEDURE_PRICING_DATABASE.find((p) => {
      const matchCat = cat === 'All' || p.category === cat;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
    if (nextMatch && cat !== 'All' && selectedProcedure.category !== cat) {
      setSelectedProcedure(nextMatch);
      setHospitalCityFilter('All');
    }
  };

  return (
    <PageContainer roleName={t('nav.procedurePricing')}>
      <div className="space-y-8">
        {/* Page Header */}
        <PageHeader title={t('pricing.title')} subtitle={t('pricing.subtitle')} />

        {/* Search + Procedure Sort Row (left-aligned vertical flow) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-left">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155]" />
            <input
              type="text"
              placeholder={t('pricing.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 text-[14px] rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20 focus:border-[#FF5C00] bg-white transition-colors"
            />
          </div>
          <div className="relative w-full sm:w-auto shrink-0">
            <ArrowUpDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none" />
            <select
              aria-label="Sort procedures"
              value={procedureSort}
              onChange={(e) => setProcedureSort(e.target.value as ProcedureSortOption)}
              className="w-full sm:w-auto pl-9 pr-4 py-2.5 text-[13px] leading-snug font-medium rounded-lg border border-[#E8ECF3] bg-white text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20 focus:border-[#FF5C00]"
            >
              <option value="default">Sort: Featured order</option>
              <option value="price_asc">Lowest benchmark first</option>
              <option value="price_desc">Highest benchmark first</option>
              <option value="stay_asc">Shortest hospital stay</option>
            </select>
          </div>
        </div>

        {/* Category filters: single scrollable row so underline never floats or clips */}
        <div
          className="flex items-center gap-5 sm:gap-6 border-b border-[#E8ECF3] overflow-x-auto pb-0"
          style={{ scrollbarWidth: 'none' }}
        >
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`py-2.5 text-[14px] font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'text-[#FF5C00] border-[#FF5C00] font-semibold'
                    : 'text-[#334155] hover:text-[#0F172A] border-transparent'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 2-Column Layout: Left Procedure List + Package Rules, Right Detail Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left items-start">
          {/* Left Column: Procedure List & Statutory Package Rules */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <Card className="overflow-hidden divide-y divide-[#E8ECF3]">
              <div className="p-3.5 bg-white/40 text-[13px] font-medium text-[#0F172A]">
                Available procedures ({filteredProcedures.length})
              </div>
              <div className="divide-y divide-[#E8ECF3]">
                {filteredProcedures.map((proc) => {
                  const isSelected = selectedProcedure.id === proc.id;
                  return (
                    <div
                      key={proc.id}
                      onClick={() => handleSelectProcedure(proc)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#FFF7ED]/70 border-l-2 border-l-[#FF5C00]'
                          : 'hover:bg-white/40 border-l-2 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[15px] font-medium text-[#0F172A] block leading-snug">
                            {proc.name}
                          </span>
                          <span className="text-[13px] text-[#334155] block">
                            {proc.category} &middot; Stay ~{proc.avgStayDays}{' '}
                            {proc.avgStayDays <= 1 ? 'day' : 'days'}
                          </span>
                        </div>
                        <span className="text-[14px] font-semibold text-[#0F172A] shrink-0 font-mono">
                          ₹{proc.fairBenchmarkINR.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {filteredProcedures.length === 0 && (
                  <div className="p-8 text-center text-[13px] text-[#334155]">
                    No procedures match your search.
                  </div>
                )}
              </div>
            </Card>

            {/* Statutory Package Rules & Patient Rights (fills left column meaningfully) */}
            {selectedProcedure.statutoryCaps.length > 0 && (
              <Card className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
                  <ShieldCheck className="w-4 h-4 text-[#FF5C00] shrink-0" />
                  <span>Package rules &amp; statutory caps</span>
                </div>
                <div className="divide-y divide-[#E8ECF3]">
                  {selectedProcedure.statutoryCaps.map((cap, idx) => (
                    <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="text-[13px] font-medium text-[#0F172A]">{cap.rule}</div>
                      <p className="text-[12px] text-[#64748B] leading-relaxed">
                        {cap.description}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Right Column: Detail Panel */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="p-5 sm:p-6 space-y-6">
              {/* Procedure Header + Tightly Grouped Price Focal Strip */}
              <div className="space-y-4 pb-4 border-b border-[#E8ECF3]">
                <div className="space-y-1">
                  <h2 className="text-[20px] font-semibold text-[#0F172A]">
                    {selectedProcedure.name}
                  </h2>
                  <p className="text-[14px] text-[#334155] max-w-2xl">
                    {selectedProcedure.description}
                  </p>
                  <p className="text-[12px] text-[#64748B]">
                    Typical stay: {selectedProcedure.avgStayDays}{' '}
                    {selectedProcedure.avgStayDays <= 1 ? 'day' : 'days'} &middot; Recovery: ~
                    {selectedProcedure.recoveryDays} days
                  </p>
                </div>

                <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3]">
                  <div>
                    <span className="text-[12px] text-[#64748B] block">Estimated total</span>
                    <span className="text-[24px] font-semibold text-[#0F172A] font-mono">
                      ₹{adjustedCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="space-y-0.5 text-[12px]">
                    {costDeltaVsBase !== 0 ? (
                      <span
                        className={`font-medium block ${
                          costDeltaVsBase < 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {costDeltaVsBase < 0 ? 'Saves ' : '+'}₹
                        {Math.abs(costDeltaVsBase).toLocaleString('en-IN')} vs ₹
                        {detailedBreakdown.baseTotal.toLocaleString('en-IN')} benchmark
                      </span>
                    ) : (
                      <span className="text-[#334155] block">Matches fair benchmark</span>
                    )}
                    <span className="text-[#64748B] block">
                      Statutory cap: ₹{selectedProcedure.nationalUpperLimitCapINR.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Room Type Selector & Budget Filter */}
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <span className="text-[14px] font-medium text-[#0F172A] flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-[#334155]" />
                    Select room type by budget
                  </span>
                  <span className="text-[12px] text-[#64748B] block">
                    {detailedBreakdown.stayDays > 0
                      ? `Calculated for ${detailedBreakdown.stayDays} ${
                          detailedBreakdown.stayDays === 1 ? 'day' : 'days'
                        } stay`
                      : 'Daycare / outpatient (₹0 room charge)'}
                  </span>
                </div>

                {/* Budget Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter rooms by daily budget">
                  {ROOM_BUDGET_FILTERS.map((bf) => {
                    const active = roomBudgetFilter === bf.id;
                    return (
                      <button
                        key={bf.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRoomBudgetFilter(bf.id)}
                        className={`px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FF5C00] border-[#FF5C00] text-white'
                            : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {bf.label}
                      </button>
                    );
                  })}
                </div>

                {/* Room Type Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {visibleRooms.map((room) => {
                    const isSelected = selectedRoomId === room.id;
                    const roomTotal = Math.round(room.ratePerDay * detailedBreakdown.stayDays);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedRoomId(room.id)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer space-y-1 ${
                          isSelected
                            ? 'border-[#FF5C00] bg-[#FFF7ED]'
                            : 'border-[#E8ECF3] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span
                            className={`text-[13px] font-semibold leading-tight ${
                              isSelected ? 'text-[#C2410C]' : 'text-[#0F172A]'
                            }`}
                          >
                            {room.label}
                          </span>
                          <span className="text-[12px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-[#334155] shrink-0">
                            {room.badge}
                          </span>
                        </div>
                        <div className="text-[13px] font-mono font-semibold text-[#0F172A]">
                          {room.ratePerDay === 0
                            ? '₹0/day'
                            : `₹${room.ratePerDay.toLocaleString('en-IN')}/day`}
                        </div>
                        <div className="text-[12px] text-[#64748B]">
                          {detailedBreakdown.stayDays > 0
                            ? `Stay total: ₹${roomTotal.toLocaleString('en-IN')}`
                            : 'Not billed for outpatient'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expanded 14-Row Standardized Itemized Breakdown */}
              <div className="space-y-3 pt-2 border-t border-[#E8ECF3]">
                <span className="text-[14px] font-medium text-[#0F172A] block">
                  Standardized itemized breakdown ({displayedBreakdownRows.length} of{' '}
                  {detailedBreakdown.rows.length} items)
                </span>

                {/* Left-aligned Category Filter Pills + Sort */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter itemized breakdown by category">
                    {BREAKDOWN_CATEGORIES.map((cat) => {
                      const active = breakdownCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setBreakdownCategory(cat)}
                          className={`px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#FF5C00] border-[#FF5C00] text-white'
                              : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                  <select
                    aria-label="Sort itemized breakdown"
                    value={breakdownSort}
                    onChange={(e) => setBreakdownSort(e.target.value as BreakdownSortOption)}
                    className="px-3 py-1.5 text-[12px] leading-snug font-medium rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20 focus:border-[#FF5C00]"
                  >
                    <option value="default">Sort: Standard order</option>
                    <option value="amount_asc">Amount: Low → High (₹)</option>
                    <option value="amount_desc">Amount: High → Low (₹)</option>
                    <option value="name_asc">Name: A → Z</option>
                  </select>
                </div>

                <div className="border-t border-[#E8ECF3] divide-y divide-[#E8ECF3]">
                  {displayedBreakdownRows.map((row) => {
                    const pctShare =
                      adjustedCost > 0 ? ((row.amount / adjustedCost) * 100).toFixed(1) : '0.0';
                    return (
                      <div
                        key={row.id}
                        className={`py-2.5 flex items-start justify-between gap-3 text-[13px] ${
                          row.isRoomRent ? 'bg-[#FFF7ED]/70 -mx-2 px-2 rounded' : ''
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[#0F172A] font-medium flex flex-wrap items-center gap-1.5">
                            <span>{row.label}</span>
                            {row.note && (
                              <span className="text-[12px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-normal">
                                {row.note}
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[#64748B]">
                            {row.category}
                            {row.detail ? ` · ${row.detail}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[#0F172A] font-mono font-medium block">
                            ₹{row.amount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[12px] text-[#64748B] font-mono">{pctShare}%</span>
                        </div>
                      </div>
                    );
                  })}

                  {breakdownCategory !== 'All' && (
                    <div className="py-2.5 flex items-center justify-between text-[13px] font-medium bg-[#F8FAFC] -mx-2 px-2 rounded">
                      <span className="text-[#334155]">{breakdownCategory} subtotal</span>
                      <span className="text-[#0F172A] font-mono">
                        ₹{filteredBreakdownSubtotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  <div className="py-3 flex items-center justify-between text-[15px] font-semibold border-t border-[#E8ECF3]">
                    <span className="text-[#0F172A]">
                      Total estimate ({selectedRoom.label})
                    </span>
                    <span className="text-[#0F172A] font-mono">
                      ₹{adjustedCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Hospital Comparison Filter & Sort Controls (left-aligned above list) */}
              <div className="space-y-3 pt-2 border-t border-[#E8ECF3]">
                <span className="text-[14px] font-medium text-[#0F172A] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#334155]" />
                  Hospital comparison
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter hospitals by city"
                    value={activeCityFilter}
                    onChange={(e) => setHospitalCityFilter(e.target.value)}
                    className="px-3 py-1.5 text-[12px] leading-snug font-medium rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20 focus:border-[#FF5C00]"
                  >
                    {availableCities.map((city) => (
                      <option key={city} value={city}>
                        {city === 'All' ? 'All cities' : city}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Sort hospitals"
                    value={hospitalSort}
                    onChange={(e) => setHospitalSort(e.target.value as HospitalSortOption)}
                    className="px-3 py-1.5 text-[12px] leading-snug font-medium rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FF5C00]/20 focus:border-[#FF5C00]"
                  >
                    <option value="price_asc">Price: Low → High</option>
                    <option value="price_desc">Price: High → Low</option>
                    <option value="name_asc">Hospital: A → Z</option>
                  </select>
                </div>

                {/* Collected Hospital Prices (Scannable Multi-Line Cards) */}
                {sortedWebRows.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#0F172A]">
                        Published hospital packages ({sortedWebRows.length})
                      </span>
                      {(collectedPrices as { updatedAt?: string }).updatedAt && (
                        <span className="text-[12px] text-[#64748B]">
                          Updated {(collectedPrices as { updatedAt?: string }).updatedAt?.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <div className="border border-[#E8ECF3] rounded-lg divide-y divide-[#E8ECF3] overflow-hidden">
                      {sortedWebRows.map((row, idx) => {
                        const pctDiff = computePercentDiff(
                          row.price,
                          selectedProcedure.fairBenchmarkINR
                        );
                        const isHigh = pctDiff > 15;
                        const isLow = pctDiff < -15;
                        return (
                          <div
                            key={`${row.hospitalName}-${idx}`}
                            className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-start sm:items-center text-[13px]"
                          >
                            <div className="sm:col-span-7 space-y-1">
                              <div className="font-medium text-[#0F172A]">{row.hospitalName}</div>
                              <div className="text-[12px] text-[#334155]">{row.city}</div>
                              <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#64748B]">
                                <span>Checked {row.checkedAt.slice(0, 10)}</span>
                                {row.sourceUrl.startsWith('https://') && (
                                  <a
                                    href={row.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#1D4ED8] hover:underline font-medium"
                                  >
                                    Verify on source
                                  </a>
                                )}
                              </div>
                            </div>
                            <div className="sm:col-span-5 sm:text-right space-y-0.5">
                              <div className="font-semibold font-mono text-[15px] text-[#0F172A]">
                                ₹{row.price.toLocaleString('en-IN')}
                              </div>
                              <div
                                className={`text-[12px] font-medium ${
                                  isHigh
                                    ? 'text-amber-700'
                                    : isLow
                                    ? 'text-emerald-700'
                                    : 'text-[#334155]'
                                }`}
                              >
                                {pctDiff > 0 ? '+' : ''}
                                {pctDiff}% vs benchmark
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Hospital Tier Comparison (Scannable Multi-Line Cards) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#0F172A]">
                      Hospital tier comparison ({sortedTierRows.length})
                    </span>
                    <span className="text-[12px] text-[#64748B]">Estimated range</span>
                  </div>

                  {sortedTierRows.length === 0 ? (
                    <div className="p-4 text-center text-[12px] text-[#64748B] border border-[#E8ECF3] rounded-lg">
                      No hospital tiers match the selected city filter.
                    </div>
                  ) : (
                    <div className="border border-[#E8ECF3] rounded-lg divide-y divide-[#E8ECF3] overflow-hidden">
                      {sortedTierRows.map((tier, idx) => {
                        const pctDiff = computePercentDiff(
                          tier.estimatedCost,
                          selectedProcedure.fairBenchmarkINR
                        );
                        const isHigh = pctDiff > 15;
                        const isLow = pctDiff < -15;
                        const tierSourceUrl = (tier as { sourceUrl?: string }).sourceUrl;
                        const tierCheckedAt = (tier as { checkedAt?: string }).checkedAt;
                        return (
                          <div
                            key={idx}
                            className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-start sm:items-center text-[13px]"
                          >
                            <div className="sm:col-span-7 space-y-1">
                              <div className="font-medium text-[#0F172A]">{tier.hospitalName}</div>
                              <div className="text-[12px] text-[#334155]">
                                {tier.tierName} &middot; {tier.city}
                              </div>
                              {(tierCheckedAt ||
                                (tierSourceUrl && tierSourceUrl.startsWith('https://'))) && (
                                <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#64748B]">
                                  {tierCheckedAt && (
                                    <span>Checked {tierCheckedAt.slice(0, 10)}</span>
                                  )}
                                  {tierSourceUrl && tierSourceUrl.startsWith('https://') && (
                                    <a
                                      href={tierSourceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#1D4ED8] hover:underline font-medium"
                                    >
                                      Verify on source
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="sm:col-span-5 sm:text-right space-y-0.5">
                              <div className="font-semibold font-mono text-[15px] text-[#0F172A]">
                                ₹{tier.estimatedCost.toLocaleString('en-IN')}
                              </div>
                              <div
                                className={`text-[12px] font-medium ${
                                  isHigh
                                    ? 'text-amber-700'
                                    : isLow
                                    ? 'text-emerald-700'
                                    : 'text-[#334155]'
                                }`}
                              >
                                {pctDiff > 0 ? '+' : ''}
                                {pctDiff}% vs benchmark
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Pre-admission Certificate Action */}
              <div className="pt-2 border-t border-[#E8ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-[13px] text-[#334155]">
                  Selected room: <strong className="text-[#0F172A]">{selectedRoom.label}</strong> (
                  {selectedRoom.ratePerDay === 0
                    ? '₹0/day'
                    : `₹${selectedRoom.ratePerDay.toLocaleString('en-IN')}/day`}
                  )
                </span>
                <Button
                  onClick={() => setShowCertificateModal(true)}
                  variant="primary"
                  size="md"
                  className="w-full sm:w-auto"
                >
                  <FileCheck2 className="w-4 h-4 mr-2" />
                  Generate upfront price certificate
                </Button>
              </div>
            </Card>
          </div>
        </div>

        {/* Full-Width Manual Bill Auditor (no empty left-column void) */}
        <BillAuditorSection
          procedure={selectedProcedure}
          roomTypeMultiplier={roomTypeMultiplier}
          roomTypeName={selectedRoom.fullName}
          selectedRoom={selectedRoom}
        />

        {/* Certificate Modal */}
        <Dialog
          isOpen={showCertificateModal}
          onClose={() => setShowCertificateModal(false)}
          title="Price transparency certificate pass"
        >
          <div className="space-y-3 text-[13px] text-left">
            <div className="p-3 sm:p-4 border border-[#E8ECF3] rounded-lg bg-[#F8FAFC] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8ECF3] pb-2">
                <div className="min-w-0">
                  <span className="text-[12px] text-[#334155] block">Certificate reference ID</span>
                  <span className="text-[13px] font-mono font-medium text-[#0F172A] break-all">
                    SUSHRIQ-CERT-2026-{selectedProcedure.id.toUpperCase()}-7892
                  </span>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="text-[12px] text-[#334155] block">Issuance date</span>
                  <span className="text-[13px] text-[#0F172A]">
                    {new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-[12px] text-[#334155] block">Procedure</span>
                  <span className="text-[#0F172A] font-medium">{selectedProcedure.name}</span>
                </div>
                <div>
                  <span className="text-[12px] text-[#334155] block">Room preference</span>
                  <span className="text-[#0F172A] font-medium">
                    {selectedRoom.fullName} (
                    {selectedRoom.ratePerDay === 0
                      ? '₹0/day'
                      : `₹${selectedRoom.ratePerDay.toLocaleString('en-IN')}/day`}
                    )
                  </span>
                </div>
              </div>

              <div className="p-2.5 bg-[#EFF4FF] border border-[#2563EB]/20 rounded-lg">
                <span className="text-[12px] text-[#2563EB] font-medium block">
                  Protected estimate amount
                </span>
                <span className="text-[20px] font-semibold text-[#2563EB] font-mono">
                  ₹{adjustedCost.toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-[#1E293B] block mt-0.5">
                  Variance beyond +10% requires clinical justification committee approval under
                  Sushriq Charter.
                </span>
              </div>
            </div>

            <div className="text-[12px] text-[#334155] space-y-1">
              <p>
                &bull; Present this certificate at hospital admission during scheduled or emergency
                admission.
              </p>
              <p>
                &bull; Hospitals are bound by pre-disclosed package limits for standard consumables
                and doctor rounds.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCertificateModal(false)}
              >
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  window.print();
                  setShowCertificateModal(false);
                }}
              >
                Download certificate PDF
              </Button>
            </div>
          </div>
        </Dialog>

        <p className="text-[12px] text-[#64748B] text-center pt-1">
          Prices shown are estimates and may vary. Please verify directly with the hospital.
        </p>
      </div>
    </PageContainer>
  );
}
