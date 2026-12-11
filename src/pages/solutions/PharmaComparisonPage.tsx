import React, { useState, useMemo, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import {
  MEDICINE_PRICE_DATABASE,
  MedicinePriceRecord,
} from '../../lib/healthcareSolutionsData';
import { getDailyMedicineCatalog } from '../../lib/medicinePriceEngine';
import {
  Search,
  MapPin,
  Phone,
  Building2,
} from 'lucide-react';

export default function PharmaComparisonPage() {
  const [catalog, setCatalog] = useState<MedicinePriceRecord[]>(MEDICINE_PRICE_DATABASE);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(
    MEDICINE_PRICE_DATABASE[0].id
  );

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
        // Cap setTimeout at 24h to avoid 32-bit timer overflow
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

  return (
    <PageContainer roleName="Medicine Price Transparency">
      <div className="space-y-8 font-sans">
        {/* Page Header */}
        <div className="space-y-1">
          <PageHeader
            title="Medicine price directory"
            subtitle="Look up verified retail prices for prescription drugs across pharmacies in your area."
          />
          {lastUpdated && (
            <p className="text-12 text-muted">
              Updated {new Date(lastUpdated).toLocaleDateString()} &middot; Automatic 24-hour market refresh
            </p>
          )}
        </div>

        {/* Search and Category Filter */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder="Search prescription drug (e.g. Augmentin, Atorva, Januvia, Pan-D, Telma, Metformin)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 text-14 rounded-md border border-border bg-canvas text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-13 text-muted mr-1 shrink-0">Category:</span>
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
          {/* Left Column: Medicine Row List (Col 4) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="text-13 text-muted">
              Prescription catalog ({filteredMedicines.length})
            </div>

            <div className="border border-border rounded-xl divide-y divide-border overflow-hidden bg-canvas max-h-[640px] overflow-y-auto">
              {filteredMedicines.length === 0 ? (
                <div className="p-6 text-center text-13 text-muted">
                  No medicines match your search.
                </div>
              ) : (
                filteredMedicines.map((med) => {
                  const isSelected = selectedMedicine?.id === med.id;
                  return (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => setSelectedMedicineId(med.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer block ${
                        isSelected
                          ? 'bg-surface border-l-2 border-l-accent'
                          : 'hover:bg-surface/70'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-14 font-medium text-ink leading-snug">
                          {med.brandName}
                        </span>
                        <span className="text-13 font-semibold text-ink shrink-0">
                          ₹{med.mrpMaxRetailINR}
                        </span>
                      </div>
                      <p className="text-12 text-muted truncate mt-0.5">
                        {med.genericMolecule}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 text-12 text-muted">
                        <span>{med.category}</span>
                        <span>•</span>
                        <span>{med.packSize}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Detail Panel (Col 8) */}
          <div className="lg:col-span-8 space-y-6">
            <Card className="p-5 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-border">
                <div>
                  <h2 className="text-20 font-semibold text-ink">
                    {selectedMedicine.brandName}
                  </h2>
                  <p className="text-13 text-body mt-1">
                    Molecule: <span className="font-medium text-ink">{selectedMedicine.genericMolecule}</span> ({selectedMedicine.category})
                  </p>
                  <p className="text-13 text-muted mt-0.5">
                    Pack: {selectedMedicine.packSize} • Strength: {selectedMedicine.dosage}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-border bg-surface shrink-0 text-left sm:text-right">
                  <span className="text-12 text-muted block">Maximum retail price (MRP)</span>
                  <span className="text-18 font-semibold text-ink block mt-0.5">
                    ₹{selectedMedicine.mrpMaxRetailINR.toFixed(2)}
                  </span>
                  <span className="text-12 text-muted block">Statutory ceiling</span>
                </div>
              </div>

              {/* Real-time Pharmacy Comparison Row List */}
              <div className="space-y-3">
                <h3 className="text-14 font-semibold text-ink flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted" />
                  Pharmacy retail price comparison
                </h3>

                <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
                  {selectedMedicine.pharmacyPrices.map((pharm, i) => (
                    <div
                      key={i}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface transition-colors"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-14 font-medium text-ink">
                            {pharm.pharmacyName}
                          </span>
                          <span className="text-12 text-muted">
                            ({pharm.type})
                          </span>
                        </div>
                        <span className="text-12 text-muted block">
                          {pharm.deliveryOrPickup} • {pharm.inStock ? 'In stock' : 'Out of stock'}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-15 font-semibold text-ink block tabular-nums">
                          ₹{pharm.priceINR.toFixed(2)}
                        </span>
                        {pharm.discountPercent > 0 && (
                          <span className="text-12 font-medium text-emerald-700">
                            {pharm.discountPercent}% below MRP
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nearby Pharmacies with Contact */}
              <div className="space-y-3">
                <h3 className="text-14 font-semibold text-ink flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted" />
                  Nearby pharmacy stock locations
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedMedicine.nearbyPharmacies.map((store, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-lg border border-border bg-canvas space-y-2 hover:bg-surface transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-14 font-medium text-ink block">
                            {store.name}
                          </span>
                          <span className="text-12 text-muted block mt-0.5">
                            {store.address}
                          </span>
                        </div>
                        <span className="text-12 text-muted shrink-0">
                          {store.distanceKm} km
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-border text-13">
                        <div>
                          <span className="text-11 text-muted block">Store rate</span>
                          <span className="font-semibold text-ink">₹{store.priceINR.toFixed(2)}</span>
                        </div>
                        <a
                          href={`tel:${store.phone}`}
                          className="inline-flex items-center gap-1 text-13 text-accent hover:underline"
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
      </div>
    </PageContainer>
  );
}
