import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { DoctorQueue } from '../../components/doctor/DoctorQueue';
import { PatientRecordViewer } from '../../components/doctor/PatientRecordViewer';
import { TeleConsultationModal } from '../../components/teleconsult/TeleConsultationModal';
import { Dialog } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';
import { doctorApi, consultationApi } from '../../lib/api';
import { cloudDb } from '../../lib/firestoreDb';
import { PhoneCall, Video, X, Shield } from 'lucide-react';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [selectedOpNumber, setSelectedOpNumber] = useState<string | null>(null);
  const [feeInput, setFeeInput] = useState<string>('');
  const [savingFee, setSavingFee] = useState(false);
  const [feeFeedback, setFeeFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Tele-Consultation State
  const [waitingCalls, setWaitingCalls] = useState<any[]>([]);
  const [incomingCall, setIncomingCall] = useState<any | null>(null);
  const [activeConsultation, setActiveConsultation] = useState<any | null>(null);
  const [isProcessingCall, setIsProcessingCall] = useState(false);

  // 1. Fetch Doctor Profile
  useEffect(() => {
    async function loadProfile() {
      try {
        const doc = await doctorApi.getMe();
        if (doc) {
          setProfile(doc);
          setIsAvailable(doc.isAvailable);
          setFeeInput(String(doc.consultFee ?? 800));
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
        const pendingCalls = calls.filter(
          (c) =>
            (c.status === 'requested' || c.status === 'in_queue') &&
            (!activeConsultation || activeConsultation.id !== c.id)
        );
        const latestWaiting = pendingCalls[0] || null;
        setIncomingCall((prev: any) => {
          if (prev && pendingCalls.some((c) => c.id === prev.id)) {
            return pendingCalls.find((c) => c.id === prev.id) || prev;
          }
          return latestWaiting;
        });
      },
      user.email,
      profile?.id
    );
    return () => unsubscribe();
  }, [user?.id, user?.email, profile?.id, activeConsultation?.id]);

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

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeeFeedback(null);
    const numericFee = Number(feeInput);
    if (!Number.isFinite(numericFee) || numericFee < 0 || numericFee > 50000) {
      setFeeFeedback({ type: 'error', text: 'Enter a valid fee between ₹0 and ₹50,000.' });
      return;
    }
    setSavingFee(true);
    try {
      const res = await doctorApi.setConsultFee(numericFee);
      setProfile((prev: any) => (prev ? { ...prev, consultFee: res.consultFee } : prev));
      setFeeInput(String(res.consultFee));
      setFeeFeedback({ type: 'success', text: `Live consulting fee updated to ₹${res.consultFee}` });
    } catch (err: any) {
      setFeeFeedback({ type: 'error', text: err.message || 'Failed to update fee.' });
    } finally {
      setSavingFee(false);
    }
  };

  // 4. Attend / Accept Consultation Call -> opens in a new full-screen tab
  const handleAcceptConsultation = async (targetCall?: any) => {
    const call = targetCall || incomingCall;
    if (!call) return;
    setIsProcessingCall(true);
    const isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
    const newTab = isMobile ? null : window.open(`/teleconsult/${call.id}?role=doctor`, '_blank');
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
        {!selectedOpNumber && (
          <>
            {/* Banner with Doctor Details, Live Consulting Fee & Availability Switch */}
            <Card className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-18 font-semibold text-[#0F172A]">
              OPD Physician Consultation Desk
            </h1>
            <p className="text-13 text-[#1E293B]">
              Evaluate assigned OPD patients, review longitudinal records, and conduct tele-consultations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile && (
              <div className="text-left sm:text-right hidden md:block">
                <div className="font-semibold text-14 text-[#0F172A]">{profile.name}</div>
                <div className="text-12 text-[#1E293B]">
                  {profile.specialty} &middot; {profile.hospitalName || 'Affiliated Hospital'}
                </div>
              </div>
            )}

            {/* Live Consulting Fee Editor */}
            <form onSubmit={handleSaveFee} className="flex items-center gap-2 bg-white/80 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5">
              <label htmlFor="doctor-consult-fee" className="text-[12px] font-medium text-[#1E293B] whitespace-nowrap">
                Live fee (₹)
              </label>
              <input
                id="doctor-consult-fee"
                type="number"
                min={0}
                max={50000}
                step={50}
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
                className="w-20 px-2 py-1 text-[13px] font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#FF5C00]"
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={savingFee}
              >
                {savingFee ? 'Saving...' : 'Update'}
              </Button>
            </form>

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
        </Card>

        {feeFeedback && (
          <div
            className={`px-4 py-2.5 rounded-lg text-[13px] font-medium border ${
              feeFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {feeFeedback.text}
          </div>
        )}

        {/* Persistent Waiting Tele-Consultation Calls Panel */}
        <Card className="p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0A0A0C]">
                Tele-Consultation Waiting Room ({waitingCalls.length})
              </h2>
              <p className="text-[12px] text-[#1E293B]">
                Live end-to-end encrypted WebRTC calls requested by patients.
              </p>
            </div>
            <span className="text-[12px] font-medium text-[#1E293B]">
              {waitingCalls.length === 0 ? 'No patients waiting in a call' : `${waitingCalls.length} patient(s) waiting`}
            </span>
          </div>

          {waitingCalls.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#F8FAFC]/80 border border-[#E5E7EB] text-[13px] text-[#1E293B]">
              No one is currently waiting in a video call. Incoming requests will appear here automatically.
            </div>
          ) : (
            <div className="space-y-2.5">
              {waitingCalls.map((call) => (
                <div
                  key={call.id}
                  className="p-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[#0A0A0C]">
                      {call.patient_name || call.patientName || 'Patient'}
                    </div>
                    <div className="text-[12px] text-[#1E293B]">
                      {call.patient_age || '—'} yrs &middot; {call.patient_gender || '—'} &middot; Blood {call.patient_blood_group || '—'} &middot; Status: {call.status === 'requested' ? 'Waiting for doctor' : call.status === 'in_queue' ? 'Waiting in queue' : 'In progress'}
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
        </Card>
          </>
        )}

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

              <div className="border border-[#E8ECF3] rounded-lg p-3 bg-[#F8FAFC] text-12 text-[#1E293B] space-y-1">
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
