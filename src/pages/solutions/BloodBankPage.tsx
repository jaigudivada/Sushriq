import React, { useState, useEffect, useMemo } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { cloudDb } from '../../lib/firestoreDb';
import {
  BLOOD_GROUPS,
  BLOOD_BANK_CITIES,
  INITIAL_BLOOD_BANKS,
  BloodGroup,
  BloodBankCenter,
  BloodDonorProfile,
  BloodRequestRecord,
} from '../../lib/bloodBankData';
import { MapPin, Droplets, Phone, Building2, UserCheck, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function BloodBankPage() {
  const { user, patient, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'request' | 'donate'>('request');

  // Location & Blood Group Search State
  const [selectedCity, setSelectedCity] = useState<string>('Bengaluru');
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
  const [donorCity, setDonorCity] = useState<string>('Bengaluru');
  const [donorBloodGroup, setDonorBloodGroup] = useState<BloodGroup>(
    (patient?.bloodGroup as BloodGroup) || 'O+'
  );
  const [donorPhone, setDonorPhone] = useState<string>(user?.phone || patient?.phone || '');
  const [donorAvailable, setDonorAvailable] = useState<boolean>(true);
  const [savingDonor, setSavingDonor] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
          setDonorCity(myDonor.city);
          setDonorBloodGroup(myDonor.bloodGroup);
          setDonorPhone(myDonor.phone);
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

  // Filter blood banks by selected city
  const cityBloodBanks: BloodBankCenter[] = useMemo(() => {
    return INITIAL_BLOOD_BANKS.filter((b) => b.city === selectedCity);
  }, [selectedCity]);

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
      const aSameCity = a.city === selectedCity ? 0 : 1;
      const bSameCity = b.city === selectedCity ? 0 : 1;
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
    if (!donorPhone.trim()) {
      alert('Please enter a contact phone number for donor coordination.');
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
    <PageContainer roleName="Blood Bank & Donor Network">
      <div className="space-y-8 text-left font-sans">
        <PageHeader
          title="Blood bank & donor network"
          subtitle="Search verified blood bank inventory by location, or connect directly with registered Sushriq donors when required units are not available."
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
              Dismiss
            </button>
          </div>
        )}

        {/* Mode Switcher: Request Blood vs Donate Blood */}
        <div className="flex items-center gap-2 border-b border-[#E8ECF3] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`px-4 py-2 rounded-lg text-[14px] font-medium transition-colors border cursor-pointer ${
              activeTab === 'request'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#E8ECF3] hover:bg-[#F8FAFC]'
            }`}
          >
            Request blood
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('donate')}
            className={`px-4 py-2 rounded-lg text-[14px] font-medium transition-colors border cursor-pointer ${
              activeTab === 'donate'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#E8ECF3] hover:bg-[#F8FAFC]'
            }`}
          >
            Donate blood {incomingDonorRequests.length > 0 ? `(${incomingDonorRequests.length})` : ''}
          </button>
        </div>

        {/* TAB 1: REQUEST BLOOD */}
        {activeTab === 'request' && (
          <div className="space-y-8">
            {/* Location & Required Blood Group Filter Card */}
            <Card className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-[13px] font-medium text-[#0F172A] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#64748B]" />
                    1. Select location (city)
                  </label>
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  >
                    {BLOOD_BANK_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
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
            </Card>

            {/* Step 1 Results: Blood Banks in Selected Location */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Blood banks in {selectedCity} for {selectedBloodGroup}
                </h2>
                <span className="text-[13px] text-[#64748B]">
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
                              <Building2 className="w-4 h-4 text-[#64748B] shrink-0" />
                              {bank.name}
                            </h3>
                            <p className="text-[12px] text-[#64748B] mt-0.5">{bank.address}</p>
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

                        <div className="text-[12px] text-[#475569] flex flex-wrap gap-x-4 gap-y-1 pt-1">
                          <span>License: {bank.licenseNo}</span>
                          <span>Hours: {bank.operatingHours}</span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {bank.phone}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E8ECF3] flex items-center justify-between">
                        <span className="text-[12px] text-[#64748B]">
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

            {/* Step 2 Fallback: Registered Sushriq Users List when Blood Group is Not Available in City Blood Banks */}
            {!hasStockInSelectedCity && (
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
                  <p className="text-[13px] text-[#64748B]">Loading registered donors...</p>
                ) : matchingUserDonors.length === 0 ? (
                  <Card className="p-6 text-center text-[13px] text-[#64748B]">
                    No registered Sushriq donors currently available for {selectedBloodGroup}. Try checking another city or encourage donors to opt in under &ldquo;Donate blood&rdquo;.
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchingUserDonors.map((donor) => (
                      <Card key={donor.id} className="p-4 flex items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-[12px] font-bold">
                              {donor.bloodGroup}
                            </span>
                            <span className="text-[14px] font-semibold text-[#0F172A]">
                              {donor.name}
                            </span>
                          </div>
                          <div className="text-[12px] text-[#64748B] flex flex-wrap items-center gap-2">
                            <span>{donor.city}</span>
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
                <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-xl bg-white">
                  {mySentRequests.map((req) => (
                    <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-[14px] font-medium text-[#0F172A]">
                          {req.bloodGroup} ({req.unitsNeeded} unit{req.unitsNeeded > 1 ? 's' : ''}) &rarr; {req.targetName}
                        </div>
                        <div className="text-[12px] text-[#64748B]">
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
                </div>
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
                  <p className="text-[13px] text-[#64748B]">
                    When a blood bank in your city runs out of your blood group, patients can send you a direct donation request.
                  </p>
                </div>

                <form onSubmit={handleSaveDonorProfile} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Your city</label>
                      <select
                        value={donorCity}
                        onChange={(e) => setDonorCity(e.target.value)}
                        className="w-full h-11 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A]"
                      >
                        {BLOOD_BANK_CITIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Blood group</label>
                      <select
                        value={donorBloodGroup}
                        onChange={(e) => setDonorBloodGroup(e.target.value as BloodGroup)}
                        className="w-full h-11 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A]"
                      >
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <Input
                    label="Contact mobile number"
                    type="tel"
                    placeholder="10-digit phone for donor coordination"
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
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
                  <p className="text-[13px] text-[#64748B]">
                    Direct requests from Sushriq patients matching your blood group ({donorBloodGroup}).
                  </p>
                </div>

                {incomingDonorRequests.length === 0 ? (
                  <div className="py-10 text-center text-[13px] text-[#64748B] border border-dashed border-[#E8ECF3] rounded-lg">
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
                        <p className="text-[12px] text-[#475569]">
                          Hospital: {req.hospitalName} ({req.city}) &middot; Phone: {req.requesterPhone}
                        </p>
                        {req.notes && (
                          <p className="text-[12px] text-[#64748B]">Note: {req.notes}</p>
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
                          <span className="inline-block text-[12px] font-medium text-[#64748B] capitalize">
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
            <div className="space-y-3">
              <h2 className="text-[18px] font-semibold text-[#0F172A]">
                Blood donation centres in {donorCity}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {INITIAL_BLOOD_BANKS.filter((b) => b.city === donorCity && b.acceptsDonations).map((bank) => (
                  <Card key={bank.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-semibold text-[#0F172A]">{bank.name}</h3>
                        <p className="text-[12px] text-[#64748B]">{bank.address}</p>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        Accepting donors
                      </span>
                    </div>
                    <div className="text-[12px] text-[#475569] flex flex-wrap gap-x-4 gap-y-1">
                      <span>Donation hours: {bank.donationSchedule}</span>
                      <span>Phone: {bank.phone}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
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
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[13px] text-[#475569]">
              Recipient: <strong className="text-[#0F172A]">{requestTarget.name}</strong> ({requestTarget.city}) &middot;{' '}
              Group: <strong className="text-red-700">{selectedBloodGroup}</strong>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as any)}
                  className="w-full h-11 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A]"
                >
                  <option value="critical">Critical (Immediate)</option>
                  <option value="urgent">Urgent (Within 6 hrs)</option>
                  <option value="standard">Scheduled Surgery</option>
                </select>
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
