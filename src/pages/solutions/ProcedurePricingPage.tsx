import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { BillAuditorSection } from '../../components/solutions/BillAuditorSection';
import {
  computePercentDiff,
  getStatusLabel,
  type HospitalPriceEntry,
} from '../../lib/priceVerification';
import collectedPrices from '../../../data/collected-prices.json';
import {
  PROCEDURE_PRICING_DATABASE,
  ProcedureCostItem,
} from '../../lib/healthcareSolutionsData';
import {
  Search,
  Building2,
  FileCheck2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
} from 'lucide-react';

export default function ProcedurePricingPage() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedProcedure, setSelectedProcedure] = useState<ProcedureCostItem>(
    PROCEDURE_PRICING_DATABASE[0]
  );
  const [roomTypeMultiplier, setRoomTypeMultiplier] = useState<number>(1.0);
  const [roomTypeName, setRoomTypeName] = useState<string>('Standard Shared / Twin Sharing');
  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(PROCEDURE_PRICING_DATABASE.map((p) => p.category)));
    return ['All', ...cats];
  }, []);

  const filteredProcedures = useMemo(() => {
    return PROCEDURE_PRICING_DATABASE.filter((p) => {
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [searchQuery, selectedCategory]);

  const adjustedCost = useMemo(() => {
    return Math.round(selectedProcedure.fairBenchmarkINR * roomTypeMultiplier);
  }, [selectedProcedure, roomTypeMultiplier]);

  const breakdownRows = [
    { label: 'Surgeon and anesthesia fees', amount: selectedProcedure.breakdown.surgeonAndAnesthesia },
    { label: 'Operating theater and surgical technology', amount: selectedProcedure.breakdown.operatingTheater },
    { label: 'Room rent allocation', amount: selectedProcedure.breakdown.roomRentPerDay },
    {
      label: 'Implants and prosthetics',
      amount: selectedProcedure.breakdown.implantsAndProsthetics,
      note: selectedProcedure.breakdown.implantsAndProsthetics > 0 ? 'NPPA capped' : undefined,
    },
    { label: 'Consumables and surgical PPE ceiling', amount: selectedProcedure.breakdown.consumablesAndPPE },
    { label: 'Post-operative medications and diagnostics', amount: selectedProcedure.breakdown.medsAndDiagnostics },
  ];

  return (
    <PageContainer roleName={t('nav.procedurePricing')}>
      <div className="space-y-8">
        
        {/* Page Header: title + one subtitle line, no card around it */}
        <PageHeader
          title={t('pricing.title')}
          subtitle={t('pricing.subtitle')}
        />

        {/* Search input: no heavy wrapping container */}
        <div className="relative max-w-xl text-left">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155]" />
          <input
            type="text"
            placeholder={t('pricing.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-4 text-[14px] rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] bg-white transition-colors"
          />
        </div>

        {/* Category filters as wrapping tabs on mobile, single row on desktop */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-5 gap-y-1 sm:gap-6 border-b border-[#E8ECF3] sm:overflow-x-auto pb-0">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`py-2.5 text-[14px] font-medium border-b-2 -mb-[1px] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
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

        {/* 2-Column Clean Layout: Left Procedure List, Right Detail Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-left items-start">
          
          {/* Left Column: Procedure List */}
          <div className="lg:col-span-5">
            <Card className="overflow-hidden divide-y divide-[#E8ECF3]">
              <div className="p-3.5 bg-white/40 text-[13px] font-medium text-[#0F172A]">
                Available procedures ({filteredProcedures.length})
              </div>
              <div className="max-h-[620px] overflow-y-auto divide-y divide-[#E8ECF3]">
                {filteredProcedures.map((proc) => {
                  const isSelected = selectedProcedure.id === proc.id;
                  return (
                    <div
                      key={proc.id}
                      onClick={() => setSelectedProcedure(proc)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-white/60 border-l-2 border-l-[#2563EB]'
                          : 'hover:bg-white/40 border-l-2 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[15px] font-medium text-[#0F172A] block leading-snug">
                            {proc.name}
                          </span>
                          <span className="text-[13px] text-[#334155] block">
                            {proc.category} &middot; Stay ~{proc.avgStayDays} {proc.avgStayDays <= 1 ? 'day' : 'days'}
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
          </div>

          {/* Right Column: Detail Panel */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Header info */}
            <Card className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E8ECF3]">
                <div className="space-y-1">
                  <h2 className="text-[20px] font-semibold text-[#0F172A]">
                    {selectedProcedure.name}
                  </h2>
                  <p className="text-[14px] text-[#1E293B] max-w-md">
                    {selectedProcedure.description}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <span className="text-[13px] text-[#334155] block">Fair benchmark</span>
                  <span className="text-[24px] font-semibold text-[#0F172A] block font-mono">
                    ₹{selectedProcedure.fairBenchmarkINR.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[12px] text-[#334155] block">
                    Statutory cap: ₹{selectedProcedure.nationalUpperLimitCapINR.toLocaleString('en-IN')}
                  </span>
                  <span className="inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    {getStatusLabel('ai_suggested_unverified')}
                  </span>
                </div>
              </div>

              {/* Itemized Cost Breakdown: 2-column row list (no 6 boxed tiles) */}
              <div className="space-y-3">
                <span className="text-[14px] font-medium text-[#0F172A] block">
                  Standardized itemized breakdown
                </span>

                <div className="border-t border-[#E8ECF3] divide-y divide-[#E8ECF3]">
                  {breakdownRows.map((row, i) => (
                    <div key={i} className="py-2.5 flex items-center justify-between text-[14px]">
                      <span className="text-[#1E293B] flex items-center gap-2">
                        {row.label}
                        {row.note && (
                          <span className="text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            {row.note}
                          </span>
                        )}
                      </span>
                      <span className="text-[#0F172A] font-mono">
                        ₹{row.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                  <div className="py-3 flex items-center justify-between text-[15px] font-semibold border-t border-[#E8ECF3]">
                    <span className="text-[#0F172A]">Total fair benchmark</span>
                    <span className="text-[#0F172A] font-mono">
                      ₹{selectedProcedure.fairBenchmarkINR.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Web-Found Hospital Prices (Tavily + Gemini) */}
              {(() => {
                const webRows = ((collectedPrices as { procedures?: Record<string, HospitalPriceEntry[]> }).procedures?.[selectedProcedure.id] || [])
                  .slice()
                  .sort((a, b) => a.price - b.price);
                if (webRows.length === 0) return null;
                return (
                  <div className="space-y-2.5 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] font-medium text-[#0F172A] flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-emerald-700" />
                        Live web-found hospital prices ({webRows.length})
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                        {getStatusLabel('web_found')} &middot; Updated {(collectedPrices as { updatedAt?: string }).updatedAt?.slice(0, 10)}
                      </span>
                    </div>
                    <div className="border border-[#E8ECF3] rounded-lg divide-y divide-[#E8ECF3] overflow-hidden">
                      {webRows.map((row, idx) => {
                        const pctDiff = computePercentDiff(row.price, selectedProcedure.fairBenchmarkINR);
                        const isHigh = pctDiff > 15;
                        const isLow = pctDiff < -15;
                        return (
                          <div
                            key={`${row.hospitalName}-${idx}`}
                            className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
                          >
                            <div className="space-y-0.5">
                              <div>
                                <span className="font-medium text-[#0F172A]">{row.hospitalName}</span>
                                <span className="text-[#334155] ml-2">({row.city})</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                                  {getStatusLabel(row.status)}
                                </span>
                                <span>Checked {row.checkedAt.slice(0, 10)}</span>
                                {row.sourceUrl.startsWith('https://') && (
                                  <a
                                    href={row.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#2563EB] hover:underline font-medium"
                                  >
                                    Verify on source
                                  </a>
                                )}
                              </div>
                            </div>
                            <div className="sm:text-right shrink-0">
                              <span className="font-medium font-mono text-[#0F172A] block sm:inline">
                                ₹{row.price.toLocaleString('en-IN')}
                              </span>
                              <span
                                className={`sm:ml-2 text-[12px] whitespace-nowrap ${
                                  isHigh ? 'text-amber-600' : isLow ? 'text-emerald-600' : 'text-[#334155]'
                                }`}
                              >
                                {pctDiff > 0 ? '+' : ''}
                                {pctDiff}% vs benchmark
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Hospital Tier Comparison */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-[#0F172A] flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#334155]" />
                    Hospital tier comparison (sorted low to high)
                  </span>
                  <span className="text-[11px] text-[#475569]">
                    Estimated range &middot; {getStatusLabel('ai_suggested_unverified')}
                  </span>
                </div>

                <div className="border border-[#E8ECF3] rounded-lg divide-y divide-[#E8ECF3] overflow-hidden">
                  {[...selectedProcedure.hospitalTiers]
                    .sort((a, b) => a.estimatedCost - b.estimatedCost)
                    .map((tier, idx) => {
                      const pctDiff = computePercentDiff(
                        tier.estimatedCost,
                        selectedProcedure.fairBenchmarkINR
                      );
                      const isHigh = pctDiff > 15;
                      const isLow = pctDiff < -15;
                      const tierStatus = (tier as { status?: string }).status ?? 'ai_suggested_unverified';
                      const tierSourceUrl = (tier as { sourceUrl?: string }).sourceUrl;
                      const tierCheckedAt = (tier as { checkedAt?: string }).checkedAt;
                      return (
                        <div
                          key={idx}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
                        >
                          <div className="space-y-0.5">
                            <div>
                              <span className="font-medium text-[#0F172A]">{tier.hospitalName}</span>
                              <span className="text-[#334155] ml-2">({tier.tierName} &middot; {tier.city})</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                Estimated range &middot; {getStatusLabel(tierStatus as Parameters<typeof getStatusLabel>[0])}
                              </span>
                              {tierCheckedAt && (
                                <span>Checked {tierCheckedAt.slice(0, 10)}</span>
                              )}
                              {tierSourceUrl && tierSourceUrl.startsWith('https://') && (
                                <a
                                  href={tierSourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#2563EB] hover:underline font-medium"
                                >
                                  Verify on source
                                </a>
                              )}
                            </div>
                          </div>
                          <div className="sm:text-right shrink-0">
                            <span className="font-medium font-mono text-[#0F172A] block sm:inline">
                              ₹{tier.estimatedCost.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`sm:ml-2 text-[12px] whitespace-nowrap ${
                                isHigh ? 'text-amber-600' : isLow ? 'text-emerald-600' : 'text-[#334155]'
                              }`}
                            >
                              {pctDiff > 0 ? '+' : ''}
                              {pctDiff}% vs benchmark
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Room Preference & Certificate Pass */}
              <div className="space-y-3 pt-2 border-t border-[#E8ECF3]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-[#0F172A]">
                    Room preference and pre-admission certificate
                  </span>
                  <span className="text-[15px] font-semibold text-[#0F172A] font-mono">
                    Estimated total: ₹{adjustedCost.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { label: 'Standard shared (1.0x)', mult: 1.0, name: 'Standard Shared / Twin Sharing' },
                    { label: 'Single private (1.25x)', mult: 1.25, name: 'Single Private Room' },
                    { label: 'Deluxe suite (1.6x)', mult: 1.6, name: 'Deluxe Suite / Executive Room' },
                  ].map((r) => (
                    <button
                      key={r.mult}
                      type="button"
                      onClick={() => {
                        setRoomTypeMultiplier(r.mult);
                        setRoomTypeName(r.name);
                      }}
                      className={`p-2.5 rounded-lg border text-left text-[13px] font-medium transition-colors cursor-pointer ${
                        roomTypeMultiplier === r.mult
                          ? 'border-[#2563EB] bg-[#EFF4FF] text-[#2563EB]'
                          : 'border-[#E8ECF3] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                <div className="pt-2">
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
              </div>

            </Card>

            {/* Multi-Line Bill Auditor with Reference Pricing */}
            <BillAuditorSection
              procedure={selectedProcedure}
              roomTypeMultiplier={roomTypeMultiplier}
              roomTypeName={roomTypeName}
            />

          </div>

        </div>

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
                    {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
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
                  <span className="text-[#0F172A] font-medium">{roomTypeName}</span>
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
                  Variance beyond +10% requires clinical justification committee approval under Sushriq Charter.
                </span>
              </div>
            </div>

            <div className="text-[12px] text-[#334155] space-y-1">
              <p>&bull; Present this certificate at hospital admission during scheduled or emergency admission.</p>
              <p>&bull; Hospitals are bound by pre-disclosed package limits for standard consumables and doctor rounds.</p>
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
                  alert('Price Transparency Certificate downloaded successfully!');
                  setShowCertificateModal(false);
                }}
              >
                Download certificate PDF
              </Button>
            </div>
          </div>
        </Dialog>

      </div>
    </PageContainer>
  );
}
