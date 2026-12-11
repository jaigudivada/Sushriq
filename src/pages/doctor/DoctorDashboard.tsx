import React, { useState, useEffect, useRef } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { DoctorQueue } from '../../components/doctor/DoctorQueue';
import { PatientRecordViewer } from '../../components/doctor/PatientRecordViewer';
import { TeleConsultationModal } from '../../components/teleconsult/TeleConsultationModal';
import { Dialog } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { doctorApi, consultationApi } from '../../lib/api';
import { cloudDb } from '../../lib/firestoreDb';
import { PhoneCall, Video, X, Shield } from 'lucide-react';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [selectedOpNumber, setSelectedOpNumber] = useState<string | null>(null);

  // Tele-Consultation State
  const [waitingCalls, setWaitingCalls] = useState<any[]>([]);
  const [incomingCall, setIncomingCall] = useState<any | null>(null);
  const [activeConsultation, setActiveConsultation] = useState<any | null>(null);
  const [isProcessingCall, setIsProcessingCall] = useState(false);
  const seenCallIdsRef = useRef<Set<string>>(new Set());

  // 1. Fetch Doctor Profile
  useEffect(() => {
    async function loadProfile() {
      try {
        const doc = await doctorApi.getMe();
        if (doc) {
          setProfile(doc);
          setIsAvailable(doc.isAvailable);
        }
      } catch (err) {
        console.warn('Failed to fetch doctor profile:', err);
      }
    }
    loadProfile();
  }, []);

  // 2. Real-time Firestore listener for waiting tele-consultation calls
  useEffect(() => {
    if (!user?.id) return;
    const unsubscribe = cloudDb.subscribeDoctorWaitingCalls(
      user.id,
      (calls) => {
        setWaitingCalls(calls);
        const now = Date.now();
        const latestRequested = calls.find((c) => {
          if (c.status !== 'requested') return false;
          if (seenCallIdsRef.current.has(c.id)) return false;
          const createdMs = Date.parse(c.createdAt || '');
          return Number.isFinite(createdMs) && now - createdMs <= 2 * 60 * 1000;
        });

        if (latestRequested && (!activeConsultation || activeConsultation.id !== latestRequested.id)) {
          seenCallIdsRef.current.add(latestRequested.id);
          setIncomingCall(latestRequested);
        } else {
          setIncomingCall((prev: any) => {
            if (!prev) return null;
            const stillRequested = calls.some((c) => c.id === prev.id && c.status === 'requested');
            return stillRequested ? prev : null;
          });
        }
      },
      user.email
    );
    return () => unsubscribe();
  }, [user?.id, user?.email, activeConsultation?.id]);

  // 3. Toggle Availability
  const handleToggleAvailability = async () => {
    const nextState = !isAvailable;
    setIsAvailable(nextState);
    try {
      await doctorApi.setAvailability(nextState);
    } catch (err) {
      console.error('Failed to update doctor availability:', err);
      setIsAvailable(!nextState);
    }
  };

  // 4. Attend / Accept Consultation Call -> opens in a new full-screen tab
  const handleAcceptConsultation = async (targetCall?: any) => {
    const call = targetCall || incomingCall;
    if (!call) return;
    setIsProcessingCall(true);
    const newTab = window.open(`/teleconsult/${call.id}?role=doctor`, '_blank');
    try {
      await consultationApi.accept(call.id);
      setIncomingCall(null);
      if (!newTab) {
        setActiveConsultation({ ...call, status: 'in_progress' });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to accept consultation.');
    } finally {
      setIsProcessingCall(false);
    }
  };

  // 5. Decline Consultation Call
  const handleDeclineConsultation = async (targetCall?: any) => {
    const call = targetCall || incomingCall;
    if (!call) return;
    setIsProcessingCall(true);
    try {
      await consultationApi.decline(call.id);
      setIncomingCall(null);
    } catch (err: any) {
      alert(err.message || 'Failed to decline consultation.');
    } finally {
      setIsProcessingCall(false);
    }
  };

  return (
    <PageContainer roleName="Doctor">
      <div className="space-y-6 font-sans text-left">
        {/* Banner with Doctor Details & Availability Switch */}
        <div className="border border-[#E8ECF3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white shadow-sm">
          <div className="space-y-1">
            <h1 className="text-18 font-semibold text-[#0F172A]">
              OPD Physician Consultation Desk
            </h1>
            <p className="text-13 text-[#64748B]">
              Evaluate assigned OPD patients, review longitudinal records, and conduct tele-consultations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile && (
              <div className="text-right hidden md:block">
                <div className="font-semibold text-14 text-[#0F172A]">{profile.name}</div>
                <div className="text-12 text-[#64748B]">
                  {profile.specialty} &middot; {profile.hospitalName || 'Affiliated Hospital'}
                </div>
              </div>
            )}

            {/* Availability Toggle Button */}
            <button
              type="button"
              onClick={handleToggleAvailability}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-13 font-medium transition-colors border cursor-pointer ${
                isAvailable
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAvailable ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'
                }`}
              />
              <span>{isAvailable ? 'Status: Online & Available' : 'Status: Offline / Busy'}</span>
            </button>
          </div>
        </div>

        {/* Persistent Waiting Tele-Consultation Calls Panel */}
        <div className="border border-[#E5E7EB] rounded-xl p-5 bg-white space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0A0A0C]">
                Tele-Consultation Waiting Room ({waitingCalls.length})
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Live end-to-end encrypted WebRTC calls requested by patients.
              </p>
            </div>
            <span className="text-[12px] font-medium text-[#475569]">
              {waitingCalls.length === 0 ? 'No patients waiting in a call' : `${waitingCalls.length} patient(s) waiting`}
            </span>
          </div>

          {waitingCalls.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-[13px] text-[#64748B]">
              No one is currently waiting in a video call. Incoming requests will appear here automatically.
            </div>
          ) : (
            <div className="space-y-2.5">
              {waitingCalls.map((call) => (
                <div
                  key={call.id}
                  className="p-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[#0A0A0C]">
                      {call.patient_name || call.patientName || 'Patient'}
                    </div>
                    <div className="text-[12px] text-[#475569]">
                      {call.patient_age || '—'} yrs &middot; {call.patient_gender || '—'} &middot; Blood {call.patient_blood_group || '—'} &middot; Status: {call.status === 'requested' ? 'Waiting for doctor' : 'In progress'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeclineConsultation(call)}
                      disabled={isProcessingCall}
                    >
                      Decline
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleAcceptConsultation(call)}
                      disabled={isProcessingCall}
                      className="bg-[#FF5C00] hover:bg-[#E04F00] text-white"
                    >
                      Attend Video Call
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Content Section: Queue or Patient Detail */}
        <div>
          {selectedOpNumber ? (
            <PatientRecordViewer
              opNumber={selectedOpNumber}
              onBack={() => setSelectedOpNumber(null)}
            />
          ) : (
            <DoctorQueue
              hospitalId={profile?.hospitalId || user?.hospitalId || ''}
              doctorId={user?.id || ''}
              onSelectPatient={(opNumber) => setSelectedOpNumber(opNumber)}
            />
          )}
        </div>

        {/* Incoming Tele-Consultation Ringing Modal */}
        {incomingCall && !activeConsultation && (
          <Dialog
            isOpen={!!incomingCall}
            onClose={() => setIncomingCall(null)}
            title="Incoming Tele-Consultation Request"
          >
            <div className="space-y-4 text-left text-13">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
                <div className="p-2.5 rounded-full bg-blue-600 text-white animate-bounce shrink-0">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-15 text-blue-950">
                    {incomingCall.patient_name || 'Patient'} is requesting consultation
                  </div>
                  <p className="text-12 text-blue-800 mt-0.5">
                    {incomingCall.patient_age} yrs &middot; {incomingCall.patient_gender} &middot; Blood group {incomingCall.patient_blood_group}
                  </p>
                  <p className="text-11 font-mono text-blue-700 mt-1">
                    ABHA: {incomingCall.universal_health_id || 'ABHA-2026-9021-4412'}
                  </p>
                </div>
              </div>

              <div className="border border-[#E8ECF3] rounded-lg p-3 bg-[#F8FAFC] text-12 text-[#64748B] space-y-1">
                <div className="flex items-center gap-1 font-medium text-[#0F172A]">
                  <Shield className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Clinical Consent Pre-Authorized</span>
                </div>
                <p>
                  Patient has consented to share their verified emergency summary, vital records, and clinical allergies for this consultation session.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeclineConsultation()}
                  disabled={isProcessingCall}
                  className="text-red-600 hover:text-red-700"
                >
                  <X className="w-4 h-4 mr-1" /> Decline
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleAcceptConsultation()}
                  disabled={isProcessingCall}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Video className="w-4 h-4 mr-1" />
                  {isProcessingCall ? 'Connecting...' : 'Accept & Start Video'}
                </Button>
              </div>
            </div>
          </Dialog>
        )}

        {/* Live Doctor Tele-Consultation Modal */}
        {activeConsultation && (
          <TeleConsultationModal
            consultationId={activeConsultation.id}
            role="doctor"
            consultationData={activeConsultation}
            onClose={() => setActiveConsultation(null)}
          />
        )}
      </div>
    </PageContainer>
  );
}
