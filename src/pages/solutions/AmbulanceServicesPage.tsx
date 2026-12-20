import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import GlideSelect from '../../components/ui/GlideSelect';
import { LocationPinMap } from '../../components/ambulance/LocationPinMap';
import { isValidMobile10, sanitizeMobile10 } from '../../lib/patientIdentity';
import {
  findNearbyHospitals,
  haversineKm,
  reverseGeocode,
  searchPlaces,
  type GeoCoords,
  type NearbyHospital,
  type PlaceSuggestion,
} from '../../lib/locationSearch';
import { useAuth } from '../../context/AuthContext';
import { cloudDb } from '../../lib/firestoreDb';
import { announceAlert } from '../../lib/tts';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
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
  Crosshair,
  Search,
  Loader2,
} from 'lucide-react';

export default function AmbulanceServicesPage() {
  const { t, i18n } = useTranslation();
  const { user, patient, isAuthenticated } = useAuth();

  // Location & Destination State
  const [pickupCity, setPickupCity] = useState<string>('');
  const [destinationCity, setDestinationCity] = useState<string>('');
  const [destinationHospital, setDestinationHospital] = useState<string>('');
  const [customHospital, setCustomHospital] = useState<string>('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [detectedAddress, setDetectedAddress] = useState<string>('');

  // Interactive editable pickup/destination + drop-pin state
  const [pickupText, setPickupText] = useState<string>('');
  const [destinationText, setDestinationText] = useState<string>('');
  const [pickupCoords, setPickupCoords] = useState<GeoCoords | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<GeoCoords | null>(null);
  const [pinMode, setPinMode] = useState<'pickup' | 'destination'>('destination');
  const [showMap, setShowMap] = useState<boolean>(true);
  const [pickupSuggestions, setPickupSuggestions] = useState<PlaceSuggestion[]>([]);
  const [destSuggestions, setDestSuggestions] = useState<PlaceSuggestion[]>([]);
  const [nearbyHospitals, setNearbyHospitals] = useState<NearbyHospital[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState<boolean>(false);
  const [hospitalsSearched, setHospitalsSearched] = useState<boolean>(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);

  // Bookings & Live Fleet State
  const [bookings, setBookings] = useState<AmbulanceBookingRecord[]>([]);
  const [liveFleet, setLiveFleet] = useState<AmbulanceUnit[]>(AMBULANCE_FLEET);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dispatch Modal State
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<AmbulanceUnit | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [contactPhone, setContactPhone] = useState(sanitizeMobile10(user?.phone || patient?.phone || ''));
  const [patientCondition, setPatientCondition] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (toastMsg) {
      announceAlert(toastMsg, i18n.resolvedLanguage || i18n.language || 'en');
    }
  }, [toastMsg, i18n.resolvedLanguage, i18n.language]);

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

  // Lookup selected destination city metadata (null until user chooses a destination)
  const destCityMeta = useMemo(
    () => (destinationCity ? AMBULANCE_CITIES.find((c) => c.name === destinationCity) || null : null),
    [destinationCity]
  );

  const isInterCity = Boolean(pickupCity && destinationCity && pickupCity !== destinationCity);
  const approxDistanceKm = useMemo(() => {
    if (pickupCoords && destinationCoords) {
      return Math.max(1, Math.round(haversineKm(pickupCoords, destinationCoords)));
    }
    if (pickupCity && destinationCity) {
      return calculateApproxDistanceKm(pickupCity, destinationCity);
    }
    return 0;
  }, [pickupCoords, destinationCoords, pickupCity, destinationCity]);

  const loadHospitalsAround = async (coords: GeoCoords) => {
    setLoadingHospitals(true);
    setHospitalsSearched(true);
    try {
      const list = await findNearbyHospitals(coords, 25000);
      setNearbyHospitals(list);
      if (list.length > 0) {
        setSelectedHospitalId(list[0].id);
        setDestinationHospital(list[0].name);
      } else {
        setSelectedHospitalId(null);
      }
    } catch {
      setNearbyHospitals([]);
      setSelectedHospitalId(null);
    } finally {
      setLoadingHospitals(false);
    }
  };

  const handleDropPin = async (mode: 'pickup' | 'destination', coords: GeoCoords) => {
    const coordsText = `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`;
    const nearest = findNearestCity(coords.lat, coords.lng);

    if (mode === 'pickup') {
      setPickupCoords(coords);
      setPickupCity(nearest);
      setPickupSuggestions([]);
      try {
        const res = await reverseGeocode(coords.lat, coords.lng);
        const label = res.displayName || `GPS ${coordsText}`;
        setPickupText(label);
        setDetectedAddress(`${label} [${coordsText}]`);
        setPickupAddress(`${label} [${coordsText}]`);
        setGpsStatus(`Pickup pinned: ${label} (${coordsText}) · Service hub: ${nearest}`);
      } catch {
        setPickupText(`GPS ${coordsText}`);
        setDetectedAddress(`GPS ${coordsText}`);
        setPickupAddress(`GPS ${coordsText}`);
        setGpsStatus(`Pickup pinned at ${coordsText} · Service hub: ${nearest}`);
      }
    } else {
      setDestinationCoords(coords);
      setDestinationCity(nearest);
      setDestSuggestions([]);
      try {
        const res = await reverseGeocode(coords.lat, coords.lng);
        const label = res.displayName || `GPS ${coordsText}`;
        setDestinationText(label);
        setGpsStatus(`Destination pinned: ${label} (${coordsText}) — finding nearby hospitals...`);
      } catch {
        setDestinationText(`GPS ${coordsText}`);
        setGpsStatus(`Destination pinned at ${coordsText} — finding nearby hospitals...`);
      }
      await loadHospitalsAround(coords);
    }
  };

  const handleSearchPickup = async () => {
    if (!pickupText.trim()) return;
    const hits = await searchPlaces(pickupText);
    setPickupSuggestions(hits);
  };

  const handleSearchDestination = async () => {
    if (!destinationText.trim()) return;
    const hits = await searchPlaces(destinationText);
    setDestSuggestions(hits);
    if (hits.length === 1) {
      await handleSelectDestinationPlace(hits[0]);
    }
  };

  const handleSelectPickupPlace = (place: PlaceSuggestion) => {
    const coords = { lat: place.lat, lng: place.lng };
    const nearest = findNearestCity(place.lat, place.lng);
    setPickupCoords(coords);
    setPickupCity(nearest);
    setPickupText(place.displayName);
    setDetectedAddress(`${place.displayName} [${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}]`);
    setPickupAddress(`${place.displayName} [${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}]`);
    setPickupSuggestions([]);
  };

  const handleSelectDestinationPlace = async (place: PlaceSuggestion) => {
    const coords = { lat: place.lat, lng: place.lng };
    const nearest = findNearestCity(place.lat, place.lng);
    setDestinationCoords(coords);
    setDestinationCity(nearest);
    setDestinationText(place.displayName);
    setDestSuggestions([]);
    await loadHospitalsAround(coords);
  };

  const handleSelectNearbyHospital = (hosp: NearbyHospital) => {
    setSelectedHospitalId(hosp.id);
    setDestinationHospital(hosp.name);
    setCustomHospital('');
    setDestinationCoords({ lat: hosp.lat, lng: hosp.lng });
  };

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
          const res = await reverseGeocode(latitude, longitude);
          preciseAddress = res.displayName || '';
        } catch {
          // Reverse geocoding unavailable; fall back to exact GPS coordinates
        }

        const resolved = preciseAddress
          ? `${preciseAddress} [${coordsText}]`
          : `GPS ${coordsText}`;
        setPickupCoords({ lat: latitude, lng: longitude });
        setPickupText(preciseAddress || `GPS ${coordsText}`);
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
    setContactPhone(sanitizeMobile10(user.phone || patient?.phone || ''));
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
    if (!isValidMobile10(contactPhone)) {
      alert('Please enter a valid 10-digit contact mobile number (digits only).');
      return;
    }

    if (!destinationHospital && !customHospital.trim()) {
      alert('Please select or enter a destination hospital.');
      return;
    }

    const finalDestCity = destinationCity || pickupCity;
    const finalDestHospital =
      destinationHospital === '__custom__'
        ? customHospital.trim() || `${finalDestCity} Hospital`
        : destinationHospital || customHospital.trim();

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
        destinationCity: finalDestCity,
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
            <div className="flex items-center gap-2 shrink-0">
              <ReadAloudButton compact text={toastMsg} />
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-[12px] text-emerald-800 font-medium bg-transparent border-0 cursor-pointer"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        )}

        {/* Location & Destination Selector Card */}
        <Card className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Editable Pickup Location */}
            <div className="space-y-2 relative">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#2563EB]" />
                  {t('ambulancePage.pickupLocation')}
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPinMode('pickup');
                      setShowMap(true);
                    }}
                    className={`text-[12px] font-medium flex items-center gap-1 bg-transparent border-0 cursor-pointer ${
                      pinMode === 'pickup' && showMap ? 'text-[#2563EB] underline' : 'text-[#475569] hover:text-[#2563EB]'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    Drop pin
                  </button>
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
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Type pickup area, street, or use GPS / drop pin"
                  value={pickupText}
                  onChange={(e) => {
                    setPickupText(e.target.value);
                    setDetectedAddress(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchPickup();
                    }
                  }}
                  className="text-[13px]"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleSearchPickup}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>
              {pickupSuggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-[#E2E8F0] rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {pickupSuggestions.map((s, idx) => (
                    <button
                      key={`${s.lat}-${s.lng}-${idx}`}
                      type="button"
                      onClick={() => handleSelectPickupPlace(s)}
                      className="w-full text-left px-3 py-2 text-[12px] text-[#0F172A] hover:bg-[#EFF6FF] bg-white border-0 cursor-pointer"
                    >
                      {s.displayName}
                    </button>
                  ))}
                </div>
              )}
              {pickupCity && (
                <div className="text-[11px] text-[#64748B]">
                  Nearest ambulance hub: <strong className="text-[#0F172A]">{pickupCity}</strong>
                </div>
              )}
            </div>

            {/* Editable Destination Location */}
            <div className="space-y-2 relative">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-red-600" />
                  Destination location
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPinMode('destination');
                    setShowMap(true);
                  }}
                  className={`text-[12px] font-medium flex items-center gap-1 bg-transparent border-0 cursor-pointer ${
                    pinMode === 'destination' && showMap ? 'text-red-600 underline' : 'text-[#475569] hover:text-red-600'
                  }`}
                >
                  <Crosshair className="w-3 h-3" />
                  Drop pin
                </button>
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="Type destination town/area (e.g. Nuzvid) or drop pin"
                  value={destinationText}
                  onChange={(e) => setDestinationText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchDestination();
                    }
                  }}
                  className="text-[13px]"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleSearchDestination}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>
              {destSuggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-[#E2E8F0] rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {destSuggestions.map((s, idx) => (
                    <button
                      key={`${s.lat}-${s.lng}-${idx}`}
                      type="button"
                      onClick={() => handleSelectDestinationPlace(s)}
                      className="w-full text-left px-3 py-2 text-[12px] text-[#0F172A] hover:bg-red-50 bg-white border-0 cursor-pointer"
                    >
                      {s.displayName}
                    </button>
                  ))}
                </div>
              )}
              {(destinationHospital || customHospital.trim()) && (
                <div className="text-[11px] text-[#64748B]">
                  Selected hospital:{' '}
                  <strong className="text-[#0F172A]">
                    {destinationHospital === '__custom__' ? customHospital : destinationHospital}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Drop-Pin Map */}
          {showMap && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPinMode('pickup')}
                    className={`px-2.5 py-1 rounded-md font-medium border cursor-pointer ${
                      pinMode === 'pickup'
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    Pin Pickup
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinMode('destination')}
                    className={`px-2.5 py-1 rounded-md font-medium border cursor-pointer ${
                      pinMode === 'destination'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    Pin Destination
                  </button>
                </div>
                <span className="text-[#64748B]">
                  Click anywhere on the map to drop the {pinMode === 'pickup' ? 'pickup' : 'destination'} pin (drag pins to adjust).
                </span>
              </div>

              <LocationPinMap
                pickupCoords={pickupCoords}
                destinationCoords={destinationCoords}
                nearbyHospitals={nearbyHospitals}
                selectedHospitalId={selectedHospitalId}
                pinMode={pinMode}
                onDropPin={handleDropPin}
                onSelectHospital={handleSelectNearbyHospital}
              />
            </div>
          )}

          {/* Surrounding Hospitals discovered around pinned / searched destination */}
          {(loadingHospitals || hospitalsSearched || nearbyHospitals.length > 0) && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-700" />
                  Hospitals around selected destination ({nearbyHospitals.length})
                </span>
                {loadingHospitals && (
                  <span className="text-[12px] text-[#64748B] flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Finding nearby hospitals...
                  </span>
                )}
              </div>

              {!loadingHospitals && nearbyHospitals.length === 0 && (
                <div className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-[#334155]">
                  <span>
                    Could not load nearby hospitals right now (map lookup service may be busy). You can retry or pick a destination hospital below.
                  </span>
                  {destinationCoords && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => loadHospitalsAround(destinationCoords)}
                    >
                      Retry search
                    </Button>
                  )}
                </div>
              )}

              {nearbyHospitals.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                  {nearbyHospitals.map((h) => {
                    const isSelected = h.id === selectedHospitalId;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => handleSelectNearbyHospital(h)}
                        className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#FF5C00] bg-[#FFF7F2]'
                            : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#0F172A] leading-snug">
                            {h.name}
                          </span>
                          <span className="text-[11px] font-mono text-emerald-700 shrink-0">
                            {h.distanceKm} km
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate mt-0.5">{h.address}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Quick Hub Selectors & Custom Hospital Override */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#E8ECF3]">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[#475569]">Quick pickup city hub</label>
              <GlideSelect
                value={pickupCity}
                placeholder="Select pickup city hub"
                onChange={(val) => {
                  setPickupCity(val);
                  const meta = AMBULANCE_CITIES.find((c) => c.name === val);
                  if (meta) {
                    setPickupCoords({ lat: meta.lat, lng: meta.lng });
                    if (!pickupText.trim()) setPickupText(meta.name);
                  }
                }}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Pickup city"
                size="lg"
                menuWidth={220}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[#475569]">Quick destination city</label>
              <GlideSelect
                value={destinationCity}
                placeholder="Select destination city"
                onChange={(val) => {
                  setDestinationCity(val);
                  const meta = AMBULANCE_CITIES.find((c) => c.name === val);
                  if (meta) {
                    const coords = { lat: meta.lat, lng: meta.lng };
                    setDestinationCoords(coords);
                    setDestinationText(meta.name);
                    if (meta.hospitals.length > 0) {
                      setDestinationHospital(meta.hospitals[0]);
                      setCustomHospital('');
                    }
                    loadHospitalsAround(coords);
                  }
                }}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Destination city"
                size="lg"
                menuWidth={220}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[#475569]">Destination hospital</label>
              <GlideSelect
                value={destinationHospital}
                placeholder="Select destination hospital"
                onChange={(val) => setDestinationHospital(val)}
                options={[
                  ...nearbyHospitals.map((h) => ({ value: h.name, label: `${h.name} (${h.distanceKm} km)` })),
                  ...(destCityMeta?.hospitals || [])
                    .filter((hosp) => !nearbyHospitals.some((n) => n.name === hosp))
                    .map((hosp) => ({ value: hosp, label: hosp })),
                  {
                    value: '__custom__',
                    label: destinationCity ? `Other hospital in ${destinationCity}...` : 'Other hospital...',
                  },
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
              placeholder={destinationCity ? `Hospital name in ${destinationCity}` : 'Enter hospital name'}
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
          {!pickupCity ? (
            <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2.5 text-[13px] text-[#334155]">
              <MapPin className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>
                Enter your pickup location, use GPS, drop a pin on the map, or choose a pickup city hub above to see available ambulances.
              </span>
            </div>
          ) : !destinationCity ? (
            <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2.5 text-[13px] text-[#334155]">
              <MapPin className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                Showing ambulances near <strong>{pickupCity}</strong>. Select or pin a destination location to estimate distance and check inter-city eligibility.
              </span>
            </div>
          ) : isInterCity ? (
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
        {!pickupCity ? null : isInterCity ? (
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
              inputMode="numeric"
              maxLength={10}
              pattern="\d{10}"
              placeholder="10-digit mobile number"
              value={contactPhone}
              onChange={(e) => setContactPhone(sanitizeMobile10(e.target.value))}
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
