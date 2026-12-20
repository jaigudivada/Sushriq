import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import GlideSelect from '../../components/ui/GlideSelect';
import { LocationPinMap } from '../../components/ambulance/LocationPinMap';
import { isValidMobile10, sanitizeMobile10 } from '../../lib/patientIdentity';
import {
  findNearbyBloodBanks,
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
  BLOOD_GROUPS,
  INITIAL_BLOOD_BANKS,
  BloodGroup,
  BloodBankCenter,
  BloodDonorProfile,
  BloodRequestRecord,
} from '../../lib/bloodBankData';
import {
  MapPin,
  Droplets,
  Phone,
  Building2,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Navigation,
  Crosshair,
  Search,
  Loader2,
} from 'lucide-react';

export default function BloodBankPage() {
  const { t, i18n } = useTranslation();
  const { user, patient, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'request' | 'donate'>('request');

  // Location & Blood Group Search State
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [locationText, setLocationText] = useState<string>('');
  const [locationCoords, setLocationCoords] = useState<GeoCoords | null>(null);
  const [locationSuggestions, setLocationSuggestions] = useState<PlaceSuggestion[]>([]);
  const [nearbyBloodBanks, setNearbyBloodBanks] = useState<NearbyHospital[]>([]);
  const [loadingNearby, setLoadingNearby] = useState<boolean>(false);
  const [nearbySearched, setNearbySearched] = useState<boolean>(false);
  const [selectedNearbyId, setSelectedNearbyId] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [showMap, setShowMap] = useState<boolean>(true);
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<BloodGroup>('O-');

  // Live Firestore / Local Data
  const [donors, setDonors] = useState<BloodDonorProfile[]>([]);
  const [requests, setRequests] = useState<BloodRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Request Modal State
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [requestTarget, setRequestTarget] = useState<{
    type: 'blood_bank' | 'user_donor';
    id: string;
    name: string;
    userId?: string;
    city: string;
  } | null>(null);
  const [unitsNeeded, setUnitsNeeded] = useState('1');
  const [urgency, setUrgency] = useState<'critical' | 'urgent' | 'standard'>('urgent');
  const [hospitalName, setHospitalName] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Donor Registration / Availability State
  const [donorCity, setDonorCity] = useState<string>('');
  const [donorBloodGroup, setDonorBloodGroup] = useState<BloodGroup>(
    (patient?.bloodGroup as BloodGroup) || 'O+'
  );
  const [donorPhone, setDonorPhone] = useState<string>(sanitizeMobile10(user?.phone || patient?.phone || ''));
  const [donorAvailable, setDonorAvailable] = useState<boolean>(true);
  const [savingDonor, setSavingDonor] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (toastMsg) {
      announceAlert(toastMsg, i18n.resolvedLanguage || i18n.language || 'en');
    }
  }, [toastMsg, i18n.resolvedLanguage, i18n.language]);

  const loadBloodBankData = async () => {
    setLoading(true);
    try {
      const [donorList, requestList] = await Promise.all([
        cloudDb.getBloodDonors(),
        cloudDb.getBloodRequests(),
      ]);
      setDonors(donorList);
      setRequests(requestList);

      if (user?.id) {
        const myDonor = donorList.find((d) => d.userId === user.id);
        if (myDonor) {
          if (myDonor.city) setDonorCity(myDonor.city);
          setDonorBloodGroup(myDonor.bloodGroup);
          setDonorPhone(sanitizeMobile10(myDonor.phone));
          setDonorAvailable(myDonor.isAvailable);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBloodBankData();
  }, [user?.id]);

  // Filter blood banks by selected city (fuzzy match for any town/area)
  const cityBloodBanks: BloodBankCenter[] = useMemo(() => {
    const q = selectedCity.trim().toLowerCase();
    if (!q) return [];
    return INITIAL_BLOOD_BANKS.filter(
      (b) => b.city.toLowerCase() === q || b.city.toLowerCase().includes(q) || q.includes(b.city.toLowerCase())
    );
  }, [selectedCity]);

  const loadBloodBanksAround = async (coords: GeoCoords) => {
    setLoadingNearby(true);
    setNearbySearched(true);
    try {
      const list = await findNearbyBloodBanks(coords, 35000);
      setNearbyBloodBanks(list);
      if (list.length > 0) setSelectedNearbyId(list[0].id);
      else setSelectedNearbyId(null);
    } catch {
      setNearbyBloodBanks([]);
      setSelectedNearbyId(null);
    } finally {
      setLoadingNearby(false);
    }
  };

  const handleDropPin = async (_mode: 'pickup' | 'destination', coords: GeoCoords) => {
    const coordsText = `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`;
    setLocationCoords(coords);
    setLocationSuggestions([]);
    try {
      const res = await reverseGeocode(coords.lat, coords.lng);
      const label = res.displayName || `GPS ${coordsText}`;
      const cityLabel = res.city || label.split(',')[0] || coordsText;
      setLocationText(label);
      setSelectedCity(cityLabel);
      setGpsStatus(`Location pinned: ${label} (${coordsText}) — finding nearby blood banks...`);
    } catch {
      setLocationText(`GPS ${coordsText}`);
      setSelectedCity(coordsText);
      setGpsStatus(`Location pinned at ${coordsText} — finding nearby blood banks...`);
    }
    await loadBloodBanksAround(coords);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser. Type your location or drop a pin on the map.');
      return;
    }
    setDetectingGps(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const coords = { lat: latitude, lng: longitude };
        setLocationCoords(coords);
        const coordsText = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
        const accuracyText = Number.isFinite(accuracy) ? ` (±${Math.round(accuracy)} m)` : '';
        try {
          const res = await reverseGeocode(latitude, longitude);
          const label = res.displayName || `GPS ${coordsText}`;
          const cityLabel = res.city || label.split(',')[0] || coordsText;
          setLocationText(label);
          setSelectedCity(cityLabel);
          setDonorCity((prev) => prev || cityLabel);
          setGpsStatus(`Detected location: ${label} (${coordsText}${accuracyText})`);
        } catch {
          setLocationText(`GPS ${coordsText}`);
          setSelectedCity(coordsText);
          setGpsStatus(`Detected GPS: ${coordsText}${accuracyText} — could not resolve street name right now.`);
        } finally {
          setDetectingGps(false);
        }
        await loadBloodBanksAround(coords);
      },
      () => {
        setGpsStatus('Location permission denied or unavailable. Type your area or drop a pin on the map.');
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSearchLocation = async () => {
    if (!locationText.trim()) return;
    const hits = await searchPlaces(locationText);
    setLocationSuggestions(hits);
    if (hits.length === 1) {
      await handleSelectLocationPlace(hits[0]);
    }
  };

  const handleSelectLocationPlace = async (place: PlaceSuggestion) => {
    const coords = { lat: place.lat, lng: place.lng };
    const cityLabel = place.city || place.displayName.split(',')[0] || place.displayName;
    setLocationCoords(coords);
    setLocationText(place.displayName);
    setSelectedCity(cityLabel);
    setLocationSuggestions([]);
    setGpsStatus(`Showing blood banks near ${place.displayName}`);
    await loadBloodBanksAround(coords);
  };

  const hasStockInSelectedCity = useMemo(() => {
    return cityBloodBanks.some((b) => (b.inventory[selectedBloodGroup] || 0) > 0);
  }, [cityBloodBanks, selectedBloodGroup]);

  // Fallback user donors matching selected blood group (same city first, excluding current user)
  const matchingUserDonors = useMemo(() => {
    const filtered = donors.filter(
      (d) =>
        d.isAvailable &&
        d.bloodGroup === selectedBloodGroup &&
        d.userId !== user?.id
    );
    return filtered.sort((a, b) => {
      const aSameCity = selectedCity && a.city && a.city.toLowerCase() === selectedCity.toLowerCase() ? 0 : 1;
      const bSameCity = selectedCity && b.city && b.city.toLowerCase() === selectedCity.toLowerCase() ? 0 : 1;
      return aSameCity - bSameCity;
    });
  }, [donors, selectedBloodGroup, selectedCity, user?.id]);

  const mySentRequests = useMemo(() => {
    if (!user?.id) return [];
    return requests.filter((r) => r.requesterId === user.id);
  }, [requests, user?.id]);

  const incomingDonorRequests = useMemo(() => {
    if (!user?.id) return [];
    return requests.filter(
      (r) =>
        r.targetType === 'user_donor' &&
        (r.targetUserId === user.id ||
          (donorAvailable && r.bloodGroup === donorBloodGroup && r.requesterId !== user.id))
    );
  }, [requests, user?.id, donorAvailable, donorBloodGroup]);

  const openRequestDialog = (target: {
    type: 'blood_bank' | 'user_donor';
    id: string;
    name: string;
    userId?: string;
    city: string;
  }) => {
    if (!isAuthenticated || !user) {
      alert('Please sign in with your patient account to submit a blood request.');
      return;
    }
    setRequestTarget(target);
    setUnitsNeeded('1');
    setUrgency('urgent');
    setHospitalName('');
    setNotes('');
    setRequestDialogOpen(true);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget || !user) return;
    if (!hospitalName.trim()) {
      alert('Please enter the hospital or ward location where blood is needed.');
      return;
    }

    setSubmittingRequest(true);
    try {
      const req: BloodRequestRecord = {
        id: `breq-${Date.now()}`,
        requesterId: user.id,
        requesterName: user.name || 'Sushriq Patient',
        requesterPhone: user.phone || patient?.phone || 'Not provided',
        targetType: requestTarget.type,
        targetId: requestTarget.id,
        targetName: requestTarget.name,
        ...(requestTarget.userId ? { targetUserId: requestTarget.userId } : {}),
        city: requestTarget.city,
        bloodGroup: selectedBloodGroup,
        unitsNeeded: Math.max(1, parseInt(unitsNeeded, 10) || 1),
        urgency,
        hospitalName: hospitalName.trim(),
        notes: notes.trim() || undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      await cloudDb.createBloodRequest(req);
      setRequestDialogOpen(false);
      setToastMsg(`Blood request (${selectedBloodGroup}) sent to ${requestTarget.name}.`);
      await loadBloodBankData();
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleSaveDonorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !user) {
      alert('Please sign in to register or update your blood donor availability.');
      return;
    }
    if (!isValidMobile10(donorPhone)) {
      alert('Please enter a valid 10-digit contact mobile number (digits only).');
      return;
    }

    setSavingDonor(true);
    try {
      const profile: BloodDonorProfile = {
        id: `donor-${user.id}`,
        userId: user.id,
        name: user.name || 'Sushriq User',
        bloodGroup: donorBloodGroup,
        city: donorCity,
        phone: donorPhone.trim(),
        isAvailable: donorAvailable,
        updatedAt: new Date().toISOString(),
      };
      await cloudDb.upsertBloodDonor(profile);
      setToastMsg(
        donorAvailable
          ? `Registered as active ${donorBloodGroup} donor in ${donorCity}.`
          : 'Your blood donor status is now paused.'
      );
      await loadBloodBankData();
    } finally {
      setSavingDonor(false);
    }
  };

  const handleRespondToRequest = async (
    reqId: string,
    status: 'accepted' | 'declined'
  ) => {
    const contactPhone = donorPhone.trim() || user?.phone || patient?.phone || '';
    await cloudDb.updateBloodRequestStatus(
      reqId,
      status,
      status === 'accepted' ? contactPhone : undefined
    );
    setToastMsg(
      status === 'accepted'
        ? 'Thank you! Blood request accepted — your contact details are shared with the requester.'
        : 'Blood request declined.'
    );
    await loadBloodBankData();
  };

  return (
    <PageContainer roleName={t('nav.bloodBank')}>
      <div className="space-y-8 text-left font-sans">
        <PageHeader
          title={t('bloodBank.title')}
          subtitle={t('bloodBank.subtitle')}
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

        {/* Mode Switcher: Request Blood vs Donate Blood */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E8ECF3] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`px-4 py-2 rounded-lg text-[14px] font-semibold transition-colors border cursor-pointer ${
              activeTab === 'request'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {t('bloodBank.tabRequest')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('donate')}
            className={`px-4 py-2 rounded-lg text-[14px] font-semibold transition-colors border cursor-pointer ${
              activeTab === 'donate'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {t('bloodBank.tabDonate')} {incomingDonorRequests.length > 0 ? `(${incomingDonorRequests.length})` : ''}
          </button>
        </div>

        {/* TAB 1: REQUEST BLOOD */}
        {activeTab === 'request' && (
          <div className="space-y-8">
            {/* Location & Required Blood Group Filter Card */}
            <Card className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2 relative">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#1E293B]" />
                      1. Search location, use GPS, or drop pin
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowMap(true)}
                        className="text-[12px] font-medium text-red-600 hover:underline flex items-center gap-1 bg-transparent border-0 cursor-pointer"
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
                      placeholder="Type any town, city, or area (e.g. Nuzvid)"
                      value={locationText}
                      onChange={(e) => {
                        setLocationText(e.target.value);
                        setSelectedCity(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchLocation();
                        }
                      }}
                      className="text-[13px]"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={handleSearchLocation}>
                      <Search className="w-4 h-4" />
                    </Button>
                  </div>
                  {locationSuggestions.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-[#E2E8F0] rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-[#F1F5F9]">
                      {locationSuggestions.map((s, idx) => (
                        <button
                          key={`${s.lat}-${s.lng}-${idx}`}
                          type="button"
                          onClick={() => handleSelectLocationPlace(s)}
                          className="w-full text-left px-3 py-2 text-[12px] text-[#0F172A] hover:bg-red-50 bg-white border-0 cursor-pointer"
                        >
                          {s.displayName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                    <Droplets className="w-4 h-4 text-red-600" />
                    2. Select required blood group
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {BLOOD_GROUPS.map((bg) => (
                      <Chip
                        key={bg}
                        active={selectedBloodGroup === bg}
                        onClick={() => setSelectedBloodGroup(bg)}
                      >
                        {bg}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>

              {showMap && (
                <div className="space-y-2">
                  <div className="text-[12px] text-[#64748B]">
                    Click anywhere on the map (or drag the pin) to find blood banks around that exact location.
                  </div>
                  <LocationPinMap
                    pickupCoords={null}
                    destinationCoords={locationCoords}
                    nearbyHospitals={nearbyBloodBanks}
                    selectedHospitalId={selectedNearbyId}
                    pinMode="destination"
                    destinationLabel="Selected location"
                    onDropPin={handleDropPin}
                    onSelectHospital={(bb) => {
                      setSelectedNearbyId(bb.id);
                      openRequestDialog({
                        type: 'blood_bank',
                        id: bb.id,
                        name: bb.name,
                        city: selectedCity,
                      });
                    }}
                  />
                </div>
              )}

              {gpsStatus && (
                <div className="text-[12px] text-[#1E293B] bg-[#F8FAFC] border border-[#E8ECF3] px-3 py-2 rounded-lg">
                  {gpsStatus}
                </div>
              )}
            </Card>

            {/* Live Nearby Blood Banks around pinned / searched location */}
            {(loadingNearby || nearbySearched || nearbyBloodBanks.length > 0) && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h2 className="text-[18px] font-semibold text-[#0F172A] flex items-center gap-2">
                    Nearby blood banks around {selectedCity}
                    {loadingNearby && <Loader2 className="w-4 h-4 animate-spin text-[#64748B]" />}
                  </h2>
                  <span className="text-[13px] text-[#334155] whitespace-nowrap shrink-0">
                    {nearbyBloodBanks.length} found nearby
                  </span>
                </div>

                {!loadingNearby && nearbyBloodBanks.length === 0 && (
                  <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[#334155] bg-[#F8FAFC]">
                    <span>
                      Could not fetch nearby blood banks for this location right now (map lookup service may be busy). Please try again or search a nearby city.
                    </span>
                    {locationCoords && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => loadBloodBanksAround(locationCoords)}
                      >
                        Retry search
                      </Button>
                    )}
                  </Card>
                )}

                {nearbyBloodBanks.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {nearbyBloodBanks.map((bb) => (
                      <Card
                        key={bb.id}
                        className={`p-5 flex flex-col justify-between gap-4 ${
                          bb.id === selectedNearbyId ? 'border-[#FF5C00]' : ''
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[15px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                              <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              {bb.name}
                            </h3>
                            <span className="text-[12px] font-mono text-emerald-700 shrink-0">
                              {bb.distanceKm} km
                            </span>
                          </div>
                          <p className="text-[12px] text-[#1E293B]">{bb.address}</p>
                          {bb.phone && (
                            <div className="text-[12px] text-[#1E293B] flex items-center gap-1 pt-0.5">
                              <Phone className="w-3 h-3" /> {bb.phone}
                            </div>
                          )}
                        </div>
                        <div className="pt-2 border-t border-[#E8ECF3] flex items-center justify-between">
                          <span className="text-[12px] text-[#1E293B]">
                            Required: <strong className="text-[#0F172A]">{selectedBloodGroup}</strong>
                          </span>
                          <Button
                            size="sm"
                            onClick={() =>
                              openRequestDialog({
                                type: 'blood_bank',
                                id: bb.id,
                                name: bb.name,
                                city: selectedCity,
                              })
                            }
                          >
                            Request blood units
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Step 1 Results: Blood Banks in Selected Location */}
            {!selectedCity.trim() ? (
              <Card className="p-6 text-center text-[13px] text-[#334155] bg-[#F8FAFC]">
                Enter a town or city, use GPS, or drop a pin on the map above to find nearby blood banks and available donors.
              </Card>
            ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Blood banks in {selectedCity} for {selectedBloodGroup}
                </h2>
                <span className="text-[13px] text-[#334155] whitespace-nowrap shrink-0">
                  {cityBloodBanks.length} licensed centre{cityBloodBanks.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cityBloodBanks.map((bank) => {
                  const units = bank.inventory[selectedBloodGroup] || 0;
                  return (
                    <Card key={bank.id} className="p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-[15px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                              <Building2 className="w-4 h-4 text-[#1E293B] shrink-0" />
                              {bank.name}
                            </h3>
                            <p className="text-[12px] text-[#1E293B] mt-0.5">{bank.address}</p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[12px] font-semibold shrink-0 ${
                              units > 0
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {units > 0 ? `${units} units available` : 'Not available (0)'}
                          </span>
                        </div>

                        <div className="text-[12px] text-[#1E293B] flex flex-wrap gap-x-4 gap-y-1 pt-1">
                          <span>License: {bank.licenseNo}</span>
                          <span>Hours: {bank.operatingHours}</span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {bank.phone}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E8ECF3] flex items-center justify-between">
                        <span className="text-[12px] text-[#1E293B]">
                          Required: <strong className="text-[#0F172A]">{selectedBloodGroup}</strong>
                        </span>
                        <Button
                          size="sm"
                          disabled={units <= 0}
                          onClick={() =>
                            openRequestDialog({
                              type: 'blood_bank',
                              id: bank.id,
                              name: bank.name,
                              city: bank.city,
                            })
                          }
                        >
                          {units > 0 ? 'Request blood units' : 'Not available'}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
            )}

            {/* Step 2 Fallback: Registered Sushriq Users List when Blood Group is Not Available in City Blood Banks */}
            {selectedCity.trim() && !hasStockInSelectedCity && (
              <div className="space-y-4 pt-2 border-t border-[#E8ECF3]">
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-[14px] font-semibold text-amber-950">
                      {selectedBloodGroup} is currently not available in {selectedCity} blood banks
                    </h3>
                    <p className="text-[13px] text-amber-900">
                      Showing registered Sushriq users with blood group <strong>{selectedBloodGroup}</strong> who opted in for emergency donation requests.
                    </p>
                  </div>
                </div>

                {loading ? (
                  <p className="text-[13px] text-[#1E293B]">Loading registered donors...</p>
                ) : matchingUserDonors.length === 0 ? (
                  <Card className="p-6 text-center text-[13px] text-[#1E293B]">
                    No registered Sushriq donors currently available for {selectedBloodGroup}. Try checking another city or encourage donors to opt in under &ldquo;Donate blood&rdquo;.
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchingUserDonors.map((donor) => (
                      <Card key={donor.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-[12px] font-bold">
                              {donor.bloodGroup}
                            </span>
                            <span className="text-[14px] font-semibold text-[#0F172A]">
                              {donor.name}
                            </span>
                          </div>
                          <div className="text-[12px] text-[#1E293B] flex flex-wrap items-center gap-2">
                            <span>{donor.city || 'Location not specified'}</span>
                            <span>&middot;</span>
                            <span className="text-emerald-700 font-medium">Available to donate</span>
                            {donor.lastDonatedDate && (
                              <>
                                <span>&middot;</span>
                                <span>Last donated: {donor.lastDonatedDate}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <Button
                          size="sm"
                          onClick={() =>
                            openRequestDialog({
                              type: 'user_donor',
                              id: donor.id,
                              userId: donor.userId,
                              name: donor.name,
                              city: donor.city,
                            })
                          }
                        >
                          Request blood
                        </Button>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sent Requests Tracker */}
            {mySentRequests.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-[#E8ECF3]">
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Your blood requests ({mySentRequests.length})
                </h2>
                <Card className="divide-y divide-[#E8ECF3]">
                  {mySentRequests.map((req) => (
                    <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-[14px] font-medium text-[#0F172A]">
                          {req.bloodGroup} ({req.unitsNeeded} unit{req.unitsNeeded > 1 ? 's' : ''}) &rarr; {req.targetName}
                        </div>
                        <div className="text-[12px] text-[#1E293B]">
                          {req.hospitalName} ({req.city}) &middot; Urgency: {req.urgency}
                        </div>
                        {req.status === 'accepted' && req.donorPhone && (
                          <div className="text-[12px] text-emerald-700 font-medium pt-0.5">
                            Donor contact:{' '}
                            <a href={`tel:${req.donorPhone}`} className="underline text-emerald-800">
                              {req.donorPhone}
                            </a>
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium capitalize self-start sm:self-center ${
                          req.status === 'accepted' || req.status === 'fulfilled'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : req.status === 'declined'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </Card>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DONATE BLOOD & INCOMING REQUESTS */}
        {activeTab === 'donate' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Donor Profile & Availability Toggle */}
              <Card className="lg:col-span-6 p-5 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold text-[#0F172A] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#2563EB]" />
                    Register or update blood donor availability
                  </h2>
                  <p className="text-[13px] text-[#1E293B]">
                    When a blood bank in your city runs out of your blood group, patients can send you a direct donation request.
                  </p>
                </div>

                <form onSubmit={handleSaveDonorProfile} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[13px] font-medium text-[#0F172A]">Your city / town</label>
                        <button
                          type="button"
                          onClick={handleDetectLocation}
                          disabled={detectingGps}
                          className="text-[11px] font-medium text-[#2563EB] hover:underline flex items-center gap-1 bg-transparent border-0 cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" />
                          {detectingGps ? 'Detecting...' : 'Use GPS'}
                        </button>
                      </div>
                      <Input
                        type="text"
                        placeholder="e.g. Nuzvid, Vijayawada, Hyderabad"
                        value={donorCity}
                        onChange={(e) => setDonorCity(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Blood group</label>
                      <GlideSelect
                        value={donorBloodGroup}
                        onChange={(val) => setDonorBloodGroup(val as BloodGroup)}
                        options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
                        ariaLabel="Blood group"
                        size="lg"
                        menuWidth={140}
                      />
                    </div>
                  </div>

                  <Input
                    label="Contact mobile number"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="\d{10}"
                    placeholder="10-digit phone for donor coordination"
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(sanitizeMobile10(e.target.value))}
                    required
                  />

                  <label className="flex items-center gap-2.5 pt-1 text-[13px] text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={donorAvailable}
                      onChange={(e) => setDonorAvailable(e.target.checked)}
                      className="w-4 h-4 rounded border-[#CBD5E1]"
                    />
                    <span>I am currently available to donate blood when requested</span>
                  </label>

                  <Button type="submit" disabled={savingDonor} className="w-full">
                    {savingDonor ? 'Saving donor status...' : 'Save blood donor profile'}
                  </Button>
                </form>
              </Card>

              {/* Incoming Peer Blood Requests */}
              <Card className="lg:col-span-6 p-5 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">
                    Incoming blood requests ({incomingDonorRequests.length})
                  </h2>
                  <p className="text-[13px] text-[#1E293B]">
                    Direct requests from Sushriq patients matching your blood group ({donorBloodGroup}).
                  </p>
                </div>

                {incomingDonorRequests.length === 0 ? (
                  <div className="py-10 text-center text-[13px] text-[#1E293B] border border-dashed border-[#E8ECF3] rounded-lg">
                    No pending blood requests for {donorBloodGroup} right now.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {incomingDonorRequests.map((req) => (
                      <div key={req.id} className="p-3.5 rounded-lg border border-[#E8ECF3] bg-[#F8FAFC] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-semibold text-[#0F172A]">
                            {req.requesterName} needs {req.unitsNeeded} unit(s) of {req.bloodGroup}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 uppercase">
                            {req.urgency}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#1E293B]">
                          Hospital: {req.hospitalName} ({req.city}) &middot; Phone: {req.requesterPhone}
                        </p>
                        {req.notes && (
                          <p className="text-[12px] text-[#1E293B]">Note: {req.notes}</p>
                        )}
                        {req.status === 'pending' ? (
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              size="sm"
                              onClick={() => handleRespondToRequest(req.id, 'accepted')}
                            >
                              Accept &amp; donate
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleRespondToRequest(req.id, 'declined')}
                            >
                              Decline
                            </Button>
                          </div>
                        ) : (
                          <span className="inline-block text-[12px] font-medium text-[#1E293B] capitalize">
                            Status: {req.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Walk-in Donation Centres in Donor's City */}
            {donorCity.trim() && (
            <div className="space-y-3">
              <h2 className="text-[18px] font-semibold text-[#0F172A]">
                Blood donation centres in {donorCity}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {INITIAL_BLOOD_BANKS.filter((b) => b.city.toLowerCase() === donorCity.trim().toLowerCase() && b.acceptsDonations).map((bank) => (
                  <Card key={bank.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-semibold text-[#0F172A]">{bank.name}</h3>
                        <p className="text-[12px] text-[#1E293B]">{bank.address}</p>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        Accepting donors
                      </span>
                    </div>
                    <div className="text-[12px] text-[#1E293B] flex flex-wrap gap-x-4 gap-y-1">
                      <span>Donation hours: {bank.donationSchedule}</span>
                      <span>Phone: {bank.phone}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
            )}
          </div>
        )}
      </div>

      {/* Request Blood Dialog */}
      <Dialog
        isOpen={requestDialogOpen}
        onClose={() => setRequestDialogOpen(false)}
        title={`Request ${selectedBloodGroup} blood`}
      >
        {requestTarget && (
          <form onSubmit={handleSubmitRequest} className="space-y-4 text-left">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[13px] text-[#1E293B]">
              Recipient: <strong className="text-[#0F172A]">{requestTarget.name}</strong> ({requestTarget.city}) &middot;{' '}
              Group: <strong className="text-red-700">{selectedBloodGroup}</strong>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Units needed"
                type="number"
                min={1}
                max={6}
                value={unitsNeeded}
                onChange={(e) => setUnitsNeeded(e.target.value)}
                required
              />
              <div>
                <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Urgency</label>
                <GlideSelect
                  value={urgency}
                  onChange={(val) => setUrgency(val as any)}
                  options={[
                    { value: 'critical', label: 'Critical (Immediate)', tag: 'SOS' },
                    { value: 'urgent', label: 'Urgent (Within 6 hrs)' },
                    { value: 'standard', label: 'Scheduled Surgery' },
                  ]}
                  ariaLabel="Urgency"
                  size="lg"
                  menuWidth={240}
                />
              </div>
            </div>

            <Input
              label="Hospital / Ward name"
              type="text"
              placeholder="e.g. Apollo Hospital, ICU Bed 4"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              required
            />

            <Input
              label="Patient note (optional)"
              type="text"
              placeholder="Any case reference or cross-match note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRequestDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingRequest}>
                {submittingRequest ? 'Sending...' : 'Send blood request'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </PageContainer>
  );
}
