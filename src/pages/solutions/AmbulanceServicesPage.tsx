import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import GlideSelect from '../../components/ui/GlideSelect';
import { useAuth } from '../../context/AuthContext';
import { cloudDb } from '../../lib/firestoreDb';
import {
  AMBULANCE_CITIES,
  AMBULANCE_FLEET,
  AmbulanceUnit,
  AmbulanceBookingRecord,
  calculateApproxDistanceKm,
  findNearestCity,
} from '../../lib/ambulanceData';
import {
  MapPin,
  Navigation,
  Building2,
  Ambulance,
  Phone,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';

export default function AmbulanceServicesPage() {
  const { t } = useTranslation();
  const { user, patient, isAuthenticated } = useAuth();

  // Location & Destination State
  const [pickupCity, setPickupCity] = useState<string>('Rajahmundry (RJY)');
  const [destinationCity, setDestinationCity] = useState<string>('Hyderabad');
  const [destinationHospital, setDestinationHospital] = useState<string>(
    'AIG Hospitals, Gachibowli, Hyderabad'
  );
  const [customHospital, setCustomHospital] = useState<string>('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [detectedAddress, setDetectedAddress] = useState<string>('');

  // Bookings & Live Fleet State
  const [bookings, setBookings] = useState<AmbulanceBookingRecord[]>([]);
  const [liveFleet, setLiveFleet] = useState<AmbulanceUnit[]>(AMBULANCE_FLEET);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dispatch Modal State
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<AmbulanceUnit | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || patient?.phone || '');
  const [patientCondition, setPatientCondition] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBookings = async () => {
    const [list, units] = await Promise.all([
      cloudDb.getAmbulanceRequests(),
      cloudDb.getAmbulanceUnits(),
    ]);
    setBookings(list);
    setLiveFleet(units);
  };

  useEffect(() => {
    loadBookings();
  }, [user?.id]);

  // Keep destination hospital synced when destination city changes
  const destCityMeta = useMemo(
    () => AMBULANCE_CITIES.find((c) => c.name === destinationCity) || AMBULANCE_CITIES[0],
    [destinationCity]
  );

  useEffect(() => {
    if (destCityMeta.hospitals.length > 0) {
      setDestinationHospital(destCityMeta.hospitals[0]);
      setCustomHospital('');
    }
  }, [destCityMeta]);

  const isInterCity = pickupCity !== destinationCity;
  const approxDistanceKm = useMemo(
    () => calculateApproxDistanceKm(pickupCity, destinationCity),
    [pickupCity, destinationCity]
  );

  const cityFleet = useMemo(() => {
    const inPickupCity = liveFleet.filter((u) => u.baseCity === pickupCity && u.available !== false);
    // When inter-city: prioritize Private Inter-City ambulances at the top
    if (isInterCity) {
      return [...inPickupCity].sort((a, b) =>
        a.supportsInterCity === b.supportsInterCity ? 0 : a.supportsInterCity ? -1 : 1
      );
    }
    // Local intra-city: show Hospital ambulances first, then Private
    return [...inPickupCity].sort((a, b) =>
      a.operatorType === b.operatorType ? 0 : a.operatorType === 'hospital' ? -1 : 1
    );
  }, [liveFleet, pickupCity, isInterCity]);

  const privateInterCityUnits = cityFleet.filter((u) => u.supportsInterCity);
  const hospitalLocalUnits = cityFleet.filter((u) => !u.supportsInterCity);

  const myBookings = useMemo(() => {
    if (!user?.id) return [];
    return bookings.filter((b) => b.requesterId === user.id);
  }, [bookings, user?.id]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser. Please select your city manually.');
      return;
    }
    setDetectingGps(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const nearest = findNearestCity(latitude, longitude);
        setPickupCity(nearest);

        const coordsText = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
        const accuracyText = Number.isFinite(accuracy) ? ` (±${Math.round(accuracy)} m)` : '';
        let preciseAddress = '';

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
              latitude
            )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const data: any = await res.json();
            if (data?.display_name) {
              preciseAddress = String(data.display_name);
            } else if (data?.address) {
              const a = data.address;
              preciseAddress = [
                a.house_number,
                a.road,
                a.neighbourhood || a.suburb || a.locality,
                a.city || a.town || a.village,
                a.state,
                a.postcode,
              ]
                .filter(Boolean)
                .join(', ');
            }
          }
        } catch {
          // Reverse geocoding unavailable; fall back to exact GPS coordinates
        }

        const resolved = preciseAddress
          ? `${preciseAddress} [${coordsText}]`
          : `GPS ${coordsText}`;
        setDetectedAddress(resolved);
        setPickupAddress(resolved);
        setGpsStatus(
          preciseAddress
            ? `Location: ${preciseAddress} (${coordsText}${accuracyText}) · Service hub: ${nearest}`
            : `Exact GPS: ${coordsText}${accuracyText} · Service hub: ${nearest}`
        );
        setDetectingGps(false);
      },
      () => {
        setGpsStatus('Location permission denied or unavailable. Please choose your present city below.');
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const openDispatchDialog = (unit: AmbulanceUnit) => {
    if (!isAuthenticated || !user) {
      alert('Please sign in with your patient account to request an ambulance dispatch.');
      return;
    }
    if (isInterCity && !unit.supportsInterCity) {
      alert(
        'Hospital-owned ambulances only cover local city limits and cannot accept long-distance inter-city transfers. Please select a Private Inter-City Ambulance.'
      );
      return;
    }
    setSelectedUnit(unit);
    setPickupAddress(detectedAddress || '');
    setContactPhone(user.phone || patient?.phone || '');
    setPatientCondition('');
    setBookingModalOpen(true);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit || !user) return;
    if (!pickupAddress.trim() || !contactPhone.trim()) {
      alert('Please enter your exact pickup address and contact mobile number.');
      return;
    }

    const finalDestHospital =
      destinationHospital === '__custom__'
        ? customHospital.trim() || `${destinationCity} Hospital`
        : destinationHospital;

    const estFare = selectedUnit.baseFare + approxDistanceKm * selectedUnit.perKmRate;

    setSubmitting(true);
    try {
      const booking: AmbulanceBookingRecord = {
        id: `amb-req-${Date.now()}`,
        requesterId: user.id,
        requesterName: user.name || 'Sushriq Patient',
        requesterPhone: contactPhone.trim(),
        operatorType: selectedUnit.operatorType,
        ambulanceId: selectedUnit.id,
        ambulanceName: selectedUnit.name,
        operatorName: selectedUnit.operatorName,
        vehicleType: selectedUnit.vehicleType,
        pickupCity,
        pickupAddress: pickupAddress.trim(),
        destinationCity,
        destinationHospital: finalDestHospital,
        isInterCity,
        estimatedKm: approxDistanceKm,
        estimatedFare: estFare,
        patientCondition: patientCondition.trim() || 'Emergency transfer',
        status: 'dispatched',
        createdAt: new Date().toISOString(),
      };
      await cloudDb.createAmbulanceRequest(booking);
      setBookingModalOpen(false);
      setToastMsg(
        `${selectedUnit.name} requested from ${pickupCity} to ${finalDestHospital}. Dispatch contact: ${selectedUnit.phone}`
      );
      await loadBookings();
    } catch (err: any) {
      alert(err?.message || 'Unable to submit ambulance dispatch request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (id: string) => {
    try {
      await cloudDb.updateAmbulanceRequestStatus(id, 'cancelled');
      setToastMsg('Ambulance request cancelled.');
      await loadBookings();
    } catch (err: any) {
      alert(err?.message || 'Unable to cancel ambulance request.');
    }
  };

  return (
    <PageContainer roleName={t('nav.ambulance')}>
      <div className="space-y-8 text-left font-sans">
        <PageHeader
          title={t('ambulancePage.title')}
          subtitle={t('ambulancePage.subtitle')}
        />

        {toastMsg && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-[13px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-[12px] text-emerald-800 font-medium bg-transparent border-0 cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        )}

        {/* Location & Destination Selector Card */}
        <Card className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Present Location */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#2563EB]" />
                  {t('ambulancePage.pickupLocation')}
                </label>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={detectingGps}
                  className="text-[12px] font-medium text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1 bg-transparent border-0 cursor-pointer"
                >
                  <Navigation className="w-3 h-3" />
                  {detectingGps ? 'Detecting...' : 'Use GPS'}
                </button>
              </div>
              <GlideSelect
                value={pickupCity}
                onChange={(val) => setPickupCity(val)}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Pickup city"
                size="lg"
                menuWidth={220}
              />
            </div>

            {/* Destination City */}
            <div className="space-y-2">
              <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-red-600" />
                Destination city
              </label>
              <GlideSelect
                value={destinationCity}
                onChange={(val) => setDestinationCity(val)}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Destination city"
                size="lg"
                menuWidth={220}
              />
            </div>

            {/* Destination Hospital */}
            <div className="space-y-2">
              <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#1E293B]" />
                Destination hospital
              </label>
              <GlideSelect
                value={destinationHospital}
                onChange={(val) => setDestinationHospital(val)}
                options={[
                  ...destCityMeta.hospitals.map((hosp) => ({ value: hosp, label: hosp })),
                  { value: '__custom__', label: `Other hospital in ${destinationCity}...` },
                ]}
                ariaLabel="Destination hospital"
                size="lg"
                menuWidth={280}
              />
            </div>
          </div>

          {destinationHospital === '__custom__' && (
            <Input
              label="Enter custom destination hospital name"
              type="text"
              placeholder={`Hospital name in ${destinationCity}`}
              value={customHospital}
              onChange={(e) => setCustomHospital(e.target.value)}
            />
          )}

          {gpsStatus && (
            <div className="text-[12px] text-[#1E293B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-2 rounded-lg">
              {gpsStatus}
            </div>
          )}

          {/* Transfer Scope Banner */}
          {isInterCity ? (
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-[14px] font-semibold text-amber-950">
                  Long-distance inter-city transfer: {pickupCity} &rarr; {destinationCity} (~{approxDistanceKm} km)
                </div>
                <p className="text-[13px] text-amber-900">
                  Standard hospital-owned ambulances only operate within local city limits (35–45 km) and cannot accept long-distance transfers. Private inter-city ICU &amp; ALS ambulances step in below to cover this route.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center gap-2.5 text-[13px] text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Local intra-city hospital transfer</strong> within {pickupCity} (~{approxDistanceKm} km). Both hospital-owned ambulances and private EMS units can accept this request.
              </span>
            </div>
          )}
        </Card>

        {/* Available Ambulances Section */}
        {isInterCity ? (
          <div className="space-y-8">
            {/* Private Inter-City Ambulances (Active for Long Distance) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Private inter-city ambulances available in {pickupCity}
                </h2>
                <span className="text-[13px] text-[#1E293B]">
                  {privateInterCityUnits.length} inter-city unit(s) ready
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {privateInterCityUnits.map((unit) => {
                  const estTotal = unit.baseFare + approxDistanceKm * unit.perKmRate;
                  return (
                    <Card key={unit.id} className="p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#2563EB] border border-blue-200 text-[11px] font-semibold">
                                PRIVATE INTER-CITY
                              </span>
                              <span className="text-[12px] text-[#1E293B] flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {unit.etaMinutes} min pickup
                              </span>
                            </div>
                            <h3 className="text-[15px] font-semibold text-[#0F172A] mt-1.5 flex items-center gap-1.5">
                              <Ambulance className="w-4 h-4 text-[#2563EB] shrink-0" />
                              {unit.name}
                            </h3>
                            <p className="text-[12px] text-[#1E293B]">
                              {unit.operatorName} &middot; {unit.vehicleType}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {unit.equipment.map((eq) => (
                            <span
                              key={eq}
                              className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E8ECF3] text-[11px] text-[#1E293B]"
                            >
                              {eq}
                            </span>
                          ))}
                        </div>

                        <div className="text-[12px] text-[#1E293B] flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {unit.phone}
                          </span>
                          <span>
                            ₹{unit.baseFare.toLocaleString('en-IN')} base + ₹{unit.perKmRate}/km &middot; Est:{' '}
                            <strong className="text-[#0F172A]">₹{estTotal.toLocaleString('en-IN')}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#E8ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <span className="text-[12px] text-emerald-700 font-medium">
                          Accepts {pickupCity} &rarr; {destinationCity}
                        </span>
                        <Button size="sm" onClick={() => openDispatchDialog(unit)}>
                          Request private ambulance
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Hospital Ambulances (Marked Local-Only / Disabled for Long Distance) */}
            <div className="space-y-3 pt-2 border-t border-[#E8ECF3]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h2 className="text-[16px] font-semibold text-[#1E293B]">
                  Hospital ambulances in {pickupCity} (Local city range only)
                </h2>
                <span className="text-[12px] text-[#334155]">Cannot accept inter-city requests</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hospitalLocalUnits.map((unit) => (
                  <Card key={unit.id} className="p-4 bg-[#F8FAFC] opacity-80 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold">
                          HOSPITAL AMBULANCE
                        </span>
                        <span className="text-[11px] text-red-700 font-medium">
                          Max {unit.maxRangeKm} km local radius
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[#0F172A] pt-1">{unit.name}</h3>
                      <p className="text-[12px] text-[#1E293B]">
                        {unit.operatorName} &middot; {unit.vehicleType}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#E8ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-[12px] text-[#1E293B]">
                        Cannot accept {approxDistanceKm} km inter-city transfer
                      </span>
                      <Button size="sm" variant="secondary" disabled>
                        Local only
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* INTRA-CITY: Both Hospital and Private Ambulances Available */
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-[18px] font-semibold text-[#0F172A]">
                Available hospital &amp; private ambulances in {pickupCity}
              </h2>
              <span className="text-[13px] text-[#1E293B]">
                {cityFleet.length} unit(s) available nearby
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cityFleet.map((unit) => {
                const estTotal = unit.baseFare + approxDistanceKm * unit.perKmRate;
                return (
                  <Card key={unit.id} className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            unit.operatorType === 'hospital'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-blue-50 text-[#2563EB] border-blue-200'
                          }`}
                        >
                          {unit.operatorType === 'hospital' ? 'HOSPITAL AMBULANCE' : 'PRIVATE EMS'}
                        </span>
                        <span className="text-[12px] text-[#1E293B] flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {unit.etaMinutes} min ETA
                        </span>
                      </div>

                      <div>
                        <h3 className="text-[15px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <Ambulance className="w-4 h-4 text-[#0F172A] shrink-0" />
                          {unit.name}
                        </h3>
                        <p className="text-[12px] text-[#1E293B]">
                          {unit.operatorName} &middot; {unit.vehicleType}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {unit.equipment.map((eq) => (
                          <span
                            key={eq}
                            className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E8ECF3] text-[11px] text-[#1E293B]"
                          >
                            {eq}
                          </span>
                        ))}
                      </div>

                      <div className="text-[12px] text-[#1E293B] flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {unit.phone}
                        </span>
                        <span>
                          Est. local fare: <strong className="text-[#0F172A]">₹{estTotal.toLocaleString('en-IN')}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E8ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <span className="text-[12px] text-emerald-700 font-medium">Available for city transfer</span>
                      <Button size="sm" onClick={() => openDispatchDialog(unit)}>
                        Dispatch ambulance
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Active & Past Ambulance Bookings */}
        {myBookings.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[#E8ECF3]">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Your ambulance dispatch bookings ({myBookings.length})
            </h2>
            <Card className="divide-y divide-[#E8ECF3]">
              {myBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[#0F172A]">
                      {b.ambulanceName} ({b.operatorType === 'private' ? 'Private Inter-City' : 'Hospital'})
                    </div>
                    <div className="text-[12px] text-[#1E293B]">
                      From: {b.pickupAddress}, {b.pickupCity} &rarr; {b.destinationHospital} ({b.destinationCity}, ~{b.estimatedKm} km)
                    </div>
                    <div className="text-[12px] text-[#1E293B]">
                      Est. fare: ₹{b.estimatedFare.toLocaleString('en-IN')} &middot; Case: {b.patientCondition}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium capitalize ${
                        b.status === 'cancelled'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.status === 'dispatched' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleCancelBooking(b.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          </div>
        )}
      </div>

      {/* Dispatch Confirmation Dialog */}
      <Dialog
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="Confirm ambulance dispatch"
      >
        {selectedUnit && (
          <form onSubmit={handleConfirmBooking} className="space-y-4 text-left">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[13px] text-[#1E293B] space-y-1">
              <div className="font-semibold text-[#0F172A]">{selectedUnit.name}</div>
              <div>
                Route: <strong>{pickupCity}</strong> &rarr;{' '}
                <strong>
                  {destinationHospital === '__custom__'
                    ? customHospital || destinationCity
                    : destinationHospital}
                </strong>{' '}
                (~{approxDistanceKm} km)
              </div>
              <div>
                Estimated fare:{' '}
                <strong className="text-[#0F172A]">
                  ₹{(selectedUnit.baseFare + approxDistanceKm * selectedUnit.perKmRate).toLocaleString('en-IN')}
                </strong>{' '}
                ({selectedUnit.vehicleType})
              </div>
            </div>

            <Input
              label="Exact pickup address / landmark"
              type="text"
              placeholder={`Ward, hospital gate, or street address in ${pickupCity}`}
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              required
            />

            <Input
              label="Attendant / Patient contact phone"
              type="tel"
              placeholder="10-digit mobile number"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              required
            />

            <Input
              label="Patient condition / support needed"
              type="text"
              placeholder="e.g. Ventilator support, cardiac monitoring, stretcher transfer"
              value={patientCondition}
              onChange={(e) => setPatientCondition(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBookingModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Dispatching...' : 'Confirm & dispatch ambulance'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </PageContainer>
  );
}
