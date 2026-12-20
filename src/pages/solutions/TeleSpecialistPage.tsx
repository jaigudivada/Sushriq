import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { StatRow } from '../../components/ui/StatRow';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { TeleConsultationModal } from '../../components/teleconsult/TeleConsultationModal';
import { doctorApi, consultationApi, createWebSocket } from '../../lib/api';
import { cloudDb } from '../../lib/firestoreDb';
import { useAuth } from '../../context/AuthContext';
import { announceAlert } from '../../lib/tts';
import { Shield, Clock, PhoneOff } from 'lucide-react';

interface DoctorDirectoryItem {
  id: string;
  userId?: string;
  email?: string;
  name: string;
  specialty: string;
  qualifications: string;
  hospitalAffiliation: string;
  city: string;
  yearsExp: number;
  consultFee: number;
  teleEnabled: boolean;
  isAvailable: boolean;
  isOnline: boolean;
  canConnect: boolean;
  bio: string;
  isDemo: boolean;
}

const TIER_2_3_CITIES = [
  'All cities',
  'Hyderabad',
  'Bengaluru',
  'Mumbai',
  'Delhi-NCR',
  'Patna',
  'Varanasi',
  'Hubli',
  'Salem',
  'Guntur',
];

const BASE_SPECIALTIES = [
  'All specialties',
  'Interventional Cardiology',
  'Pediatric Neurology',
  'Medical Oncology',
  'Rheumatology & Autoimmune',
  'General Medicine',
];

export default function TeleSpecialistPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [selectedCity, setSelectedCity] = useState('All cities');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All specialties');
  const [showMoreCities, setShowMoreCities] = useState(false);
  const [doctors, setDoctors] = useState<DoctorDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Consent & Call State
  const [selectedDoctorForCall, setSelectedDoctorForCall] = useState<DoctorDirectoryItem | null>(null);
  const [consentDialogOpen, setConsentDialogOpen] = useState(false);
  const [isRequestingCall, setIsRequestingCall] = useState(false);
  const [activeConsultation, setActiveConsultation] = useState<any | null>(null);
  const [busyQueueConsultation, setBusyQueueConsultation] = useState<any | null>(null);
  const [isDisconnectingQueued, setIsDisconnectingQueued] = useState(false);
  const [activeQueuedAck, setActiveQueuedAck] = useState(false);

  // 1. Fetch real doctors from local DB
  const loadDoctors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await doctorApi.getDirectory(
        selectedCity === 'All cities' ? undefined : selectedCity,
        selectedSpecialty === 'All specialties' ? undefined : selectedSpecialty
      );
      setDoctors(data);
    } catch (err: any) {
      console.error('Failed to load doctors directory:', err);
      setError('Unable to load doctors directory from local backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [selectedCity, selectedSpecialty]);

  // 2. Real-time Firestore + WebSocket Presence Listener (reflects new doctors & live online/offline toggles immediately)
  useEffect(() => {
    const unsubDoctors = cloudDb.subscribeDoctors((allDocs) => {
      let filtered = allDocs;
      if (selectedCity !== 'All cities') {
        filtered = filtered.filter((d) => d.city.toLowerCase() === selectedCity.toLowerCase());
      }
      if (selectedSpecialty !== 'All specialties') {
        filtered = filtered.filter((d) => d.specialty.toLowerCase().includes(selectedSpecialty.toLowerCase()));
      }
      setDoctors(
        filtered.map((d) => ({
          ...d,
          canConnect: Boolean(d.teleEnabled && d.isAvailable && d.isOnline),
          isDemo: true,
        }))
      );
      setLoading(false);
    });

    const ws = createWebSocket((msg) => {
      if (msg.type === 'PRESENCE_UPDATE') {
        const { doctorId, isOnline, isAvailable } = msg;
        setDoctors((prev) =>
          prev.map((doc) => {
            if (doc.id === doctorId || doc.userId === doctorId) {
              const updatedOnline = isOnline !== undefined ? isOnline : doc.isOnline;
              const updatedAvailable = isAvailable !== undefined ? isAvailable : doc.isAvailable;
              return {
                ...doc,
                isOnline: updatedOnline,
                isAvailable: updatedAvailable,
                canConnect: Boolean(doc.teleEnabled && updatedAvailable && updatedOnline),
              };
            }
            return doc;
          })
        );
      }
    });

    return () => {
      unsubDoctors();
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [selectedCity, selectedSpecialty]);

  const availableSpecialties = useMemo(() => {
    const dynamic = doctors.map((d) => d.specialty).filter(Boolean);
    return Array.from(new Set([...BASE_SPECIALTIES, ...dynamic]));
  }, [doctors]);

  const visibleCities = useMemo(() => {
    if (showMoreCities || TIER_2_3_CITIES.length <= 8) {
      return TIER_2_3_CITIES;
    }
    return TIER_2_3_CITIES.slice(0, 8);
  }, [showMoreCities]);

  // Initiate Connect Flow (Show Consent Dialog First)
  const handleInitiateConnect = (doc: DoctorDirectoryItem) => {
    setSelectedDoctorForCall(doc);
    setConsentDialogOpen(true);
  };

  // Confirm Consent & Ring Doctor
  const handleConfirmConsentAndConnect = async () => {
    if (!selectedDoctorForCall) return;

    if (!user) {
      alert('Please log in with your patient account (or use Demo Patient) to start a tele-consultation.');
      return;
    }

    if (user.role !== 'patient') {
      alert(`Current session is logged in as ${user.role}. Tele-consultation requests must be initiated from a Patient account. Use the Demo Accounts switcher to switch to Rahul Mehra.`);
      return;
    }

    setIsRequestingCall(true);
    try {
      const consultation = await consultationApi.request(
        selectedDoctorForCall.id,
        'summary_and_prescriptions',
        {
          id: selectedDoctorForCall.id,
          userId: selectedDoctorForCall.userId,
          name: selectedDoctorForCall.name,
          specialty: selectedDoctorForCall.specialty,
          email: selectedDoctorForCall.email,
        }
      );
      setConsentDialogOpen(false);
      if (consultation.status === 'in_queue') {
        setBusyQueueConsultation(consultation);
        announceAlert(
          `${consultation.doctorName || selectedDoctorForCall.name} is currently busy with another patient. You can wait in the queue or disconnect the call.`,
          i18n.resolvedLanguage || i18n.language || 'en'
        );
        return;
      }
      const isMobile =
        typeof window !== 'undefined' &&
        (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
      const newTab = isMobile ? null : window.open(`/teleconsult/${consultation.id}?role=patient`, '_blank');
      if (!newTab) {
        setActiveQueuedAck(false);
        setActiveConsultation(consultation);
      }
    } catch (err: any) {
      alert(err.message || 'Unable to connect to specialist. The doctor may be offline.');
    } finally {
      setIsRequestingCall(false);
    }
  };

  const handleWaitInQueue = () => {
    if (!busyQueueConsultation) return;
    const consultation = busyQueueConsultation;
    setBusyQueueConsultation(null);
    const isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
    const newTab = isMobile
      ? null
      : window.open(`/teleconsult/${consultation.id}?role=patient&queuedAck=1`, '_blank');
    if (!newTab) {
      setActiveQueuedAck(true);
      setActiveConsultation(consultation);
    }
  };

  const handleDisconnectFromBusyQueue = async () => {
    if (!busyQueueConsultation) return;
    setIsDisconnectingQueued(true);
    try {
      await consultationApi.end(busyQueueConsultation.id, 'ended_early');
    } catch {
      // ignore
    } finally {
      setIsDisconnectingQueued(false);
      setBusyQueueConsultation(null);
    }
  };

  return (
    <PageContainer roleName={t('tele.title')}>
      <div className="space-y-8 text-left">
        {/* Page Header */}
        <PageHeader
          title={t('tele.title')}
          subtitle={t('tele.subtitle')}
        />

        {/* Three Benchmark Stats */}
        <StatRow
          stats={[
            {
              label: 'Traditional OPD wait time',
              value: '3 to 4 weeks',
              hint: '+ travel and lodging expenses',
            },
            {
              label: 'Sushriq tele-consult wait',
              value: 'Today (under 45 mins)',
              hint: 'Zero travel needed',
              tone: 'accent',
            },
            {
              label: 'Average travel savings',
              value: '₹7,500 – ₹12,000',
              hint: 'Per specialist visit',
            },
          ]}
        />

        {/* Location & Specialty Selector */}
        <div className="space-y-4 pt-2">
          {/* City Row */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <span className="text-[13px] text-[#334155] w-20 shrink-0">City:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleCities.map((city) => (
                <Chip
                  key={city}
                  active={selectedCity === city}
                  onClick={() => setSelectedCity(city)}
                  size="sm"
                >
                  {city}
                </Chip>
              ))}
              {TIER_2_3_CITIES.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowMoreCities(!showMoreCities)}
                  className="text-[13px] text-[#2563EB] hover:underline px-2 py-1 cursor-pointer"
                >
                  {showMoreCities ? 'Less' : 'More'}
                </button>
              )}
            </div>
          </div>

          {/* Specialty Row */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <span className="text-[13px] text-[#334155] w-20 shrink-0">Specialty:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {availableSpecialties.map((spec) => (
                <Chip
                  key={spec}
                  active={selectedSpecialty === spec}
                  onClick={() => setSelectedSpecialty(spec)}
                  size="sm"
                >
                  {spec}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        {/* Specialists Directory List */}
        <div className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="text-[15px] font-medium text-[#0F172A]">
              Available specialists ({doctors.length})
            </h2>
            <span className="text-[13px] text-[#334155]">
              Live database & presence status
            </span>
          </div>

          {loading ? (
            <div className="text-center py-12 text-[13px] text-[#1E293B]">
              Loading verified specialists from database...
            </div>
          ) : error ? (
            <div className="text-center py-8 p-4 border border-red-200 rounded-xl bg-red-50 text-red-700 text-[13px]">
              {error}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {doctors.map((doc) => {
                const initials =
                  doc.name
                    .replace('Dr. ', '')
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('') || 'DR';

                return (
                  <Card
                    key={doc.id}
                    className="p-5 flex flex-col justify-between space-y-4"
                  >
                    {/* Doctor Header */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] text-[#0F172A] font-medium text-[14px] flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-medium text-[#0F172A] leading-snug">
                              {doc.name}
                            </h3>
                            <p className="text-[13px] text-[#334155] leading-snug">{doc.specialty}</p>
                          </div>
                        </div>

                        {/* Real Online/Offline Status Indicator */}
                        {doc.isOnline ? (
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                            Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500 font-medium bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200 shrink-0 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Offline
                          </span>
                        )}
                      </div>

                      <div className="text-[13px] text-[#334155] space-y-0.5">
                        <p className="text-[#1E293B]">{doc.qualifications}</p>
                        <p>
                          {doc.hospitalAffiliation}, {doc.city} &middot; {doc.yearsExp}+ yrs exp
                        </p>
                      </div>

                      {doc.bio && (
                        <p className="text-[12px] text-[#1E293B] line-clamp-2 leading-relaxed">
                          {doc.bio}
                        </p>
                      )}

                      <div className="text-[13px] text-[#1E293B] py-2 border-y border-[#E8ECF3] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#334155]">
                          Hospital status:{' '}
                          <strong className="font-medium text-[#0F172A]">Active roster</strong>
                        </span>
                        <span>
                          Tele-wait:{' '}
                          <strong className="font-medium text-[#2563EB]">
                            {doc.isOnline ? 'Instant / < 15 min' : 'Physician offline'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3 border-t border-[#E8ECF3] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-[12px] text-[#334155] block">Consultation fee</span>
                        <span className="text-[16px] font-semibold text-[#0F172A] font-mono">
                          ₹{Number(doc.consultFee || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant={doc.isOnline ? 'primary' : 'secondary'}
                        disabled={!doc.isOnline}
                        onClick={() => handleInitiateConnect(doc)}
                      >
                        {doc.isOnline ? 'Connect video' : 'Doctor offline'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {!loading && doctors.length === 0 && (
            <div className="text-center py-12 border border-[#E8ECF3] rounded-xl p-6 space-y-2">
              <p className="text-[14px] text-[#1E293B]">
                No verified specialists listed for the selected filters.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedCity('All cities');
                  setSelectedSpecialty('All specialties');
                }}
              >
                Reset filters
              </Button>
            </div>
          )}
        </div>

        {/* Patient Consent Dialog (Required before connecting) */}
        {consentDialogOpen && selectedDoctorForCall && (
          <Dialog
            isOpen={consentDialogOpen}
            onClose={() => setConsentDialogOpen(false)}
            title="Tele-consultation Clinical Consent"
          >
            <div className="space-y-4 text-left text-[13px]">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-[14px]">
                  <Shield className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Temporary Clinical Access Disclosure</span>
                </div>
                <p className="leading-relaxed">
                  By clicking <strong>Confirm & Connect</strong>, you grant temporary 2-hour clinical consent for{' '}
                  <strong>{selectedDoctorForCall.name}</strong> ({selectedDoctorForCall.specialty}) to view your:
                </p>
                <ul className="list-disc list-inside space-y-1 text-blue-800 text-[12px] pl-1">
                  <li>Universal Health ID & verified emergency profile</li>
                  <li>Critical allergies & chronic medical conditions</li>
                  <li>Recent vitals & prior outpatient prescriptions</li>
                </ul>
              </div>

              <div className="border border-[#E8ECF3] rounded-lg p-3 bg-[#F8FAFC] space-y-1 text-[12px] text-[#1E293B]">
                <div className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Time-limited & revocable</span>
                </div>
                <p>
                  Access automatically expires when the consultation concludes or after 2 hours. An audit log entry will be permanently written to the Sushriq compliance ledger.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConsentDialogOpen(false)}
                  disabled={isRequestingCall}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmConsentAndConnect}
                  disabled={isRequestingCall}
                >
                  {isRequestingCall ? 'Connecting doctor...' : 'Confirm & Connect'}
                </Button>
              </div>
            </div>
          </Dialog>
        )}

        {/* Patient Notification: Doctor Busy / Queue Pop-Up */}
        {busyQueueConsultation && (
          <Dialog
            isOpen={!!busyQueueConsultation}
            onClose={handleDisconnectFromBusyQueue}
            title="Doctor Currently Busy"
          >
            <div className="space-y-4 text-left text-[13px]">
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-red-950 flex items-start gap-3">
                <div className="p-2 rounded-full bg-red-600 text-white shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[14px]">
                    {busyQueueConsultation.doctorName || selectedDoctorForCall?.name || 'The doctor'} is currently busy
                  </p>
                  <p className="text-[12.5px] text-red-900 leading-relaxed">
                    The doctor is attending another live consultation right now. Would you like to wait in the queue or disconnect the call?
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnectFromBusyQueue}
                  disabled={isDisconnectingQueued}
                  className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <PhoneOff className="w-3.5 h-3.5 mr-1" />
                  {isDisconnectingQueued ? 'Disconnecting...' : 'Disconnect Call'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleWaitInQueue}
                  disabled={isDisconnectingQueued}
                  className="bg-[#FF5C00] hover:bg-[#E04F00] text-white"
                >
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  Wait in Queue
                </Button>
              </div>
            </div>
          </Dialog>
        )}

        {/* Full WebRTC Live Virtual Clinic Modal */}
        {activeConsultation && (
          <TeleConsultationModal
            consultationId={activeConsultation.id}
            role="patient"
            consultationData={activeConsultation}
            initialQueuedAcknowledged={activeQueuedAck}
            onClose={() => {
              setActiveConsultation(null);
              setActiveQueuedAck(false);
            }}
          />
        )}
      </div>
    </PageContainer>
  );
}
