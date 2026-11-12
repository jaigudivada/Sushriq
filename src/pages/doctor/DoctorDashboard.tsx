import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { DoctorQueue } from '../../components/doctor/DoctorQueue';
import { PatientRecordViewer } from '../../components/doctor/PatientRecordViewer';
import { TeleConsultationModal } from '../../components/teleconsult/TeleConsultationModal';
import { Dialog } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { doctorApi, consultationApi, createWebSocket } from '../../lib/api';
import { Phone, PhoneCall, Video, CheckCircle, X, Shield, Activity } from 'lucide-react';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [selectedOpNumber, setSelectedOpNumber] = useState<string | null>(null);

  // Tele-Consultation State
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
        }
      } catch (err) {
        console.warn('Failed to fetch doctor profile:', err);
      }
    }
    loadProfile();
  }, []);

  // 2. Poll for incoming consultations & listen to WebSocket
  useEffect(() => {
    const checkIncoming = async () => {
      try {
        const incoming = await doctorApi.getIncoming();
        if (incoming && incoming.status === 'requested') {
          setIncomingCall(incoming);
        }
      } catch (err) {
        // silent
      }
    };

    checkIncoming();
    const interval = setInterval(checkIncoming, 4000);

    const ws = createWebSocket((msg) => {
      if (msg.type === 'INCOMING_CONSULTATION') {
        setIncomingCall(msg.consultation);
      } else if (msg.type === 'CONSULTATION_STATUS_UPDATE') {
        if (msg.status === 'ended' && activeConsultation?.id === msg.consultationId) {
          setActiveConsultation((prev: any) => prev ? { ...prev, status: 'ended' } : null);
        }
      }
    });

    return () => {
      clearInterval(interval);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [activeConsultation]);

  // 3. Toggle Availability
  const handleToggleAvailability = async () => {
    const nextState = !isAvailable;
    setIsAvailable(nextState);
    try {
      await doctorApi.setAvailability(nextState);
    } catch (err) {
      console.error('Failed to update doctor availability:', err);
      setIsAvailable(!nextState); // rollback
    }
  };

  // 4. Accept Incoming Consultation
  const handleAcceptConsultation = async () => {
    if (!incomingCall) return;
    setIsProcessingCall(true);
    try {
      await consultationApi.accept(incomingCall.id);
      setActiveConsultation(incomingCall);
      setIncomingCall(null);
    } catch (err: any) {
      alert(err.message || 'Failed to accept consultation.');
    } finally {
      setIsProcessingCall(false);
    }
  };

  // 5. Decline Incoming Consultation
  const handleDeclineConsultation = async () => {
    if (!incomingCall) return;
    setIsProcessingCall(true);
    try {
      await consultationApi.decline(incomingCall.id);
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
                  onClick={handleDeclineConsultation}
                  disabled={isProcessingCall}
                  className="text-red-600 hover:text-red-700"
                >
                  <X className="w-4 h-4 mr-1" /> Decline
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleAcceptConsultation}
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
