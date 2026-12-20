import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { VisitStatusCard } from '../../components/patient/VisitStatusCard';
import { PhoneUpdateForm } from '../../components/patient/PhoneUpdateForm';
import { PatientUploadModal } from '../../components/patient/PatientUploadModal';
import { RecordDetailPanel } from '../../components/patient/RecordDetailPanel';
import { PrescriptionRecordDetails, hasPrescriptionDetails } from '../../components/patient/PrescriptionRecordDetails';
import { EmergencyQrCard } from '../../components/patient/EmergencyQrCard';
import { ReadAloudButton } from '../../components/ui/ReadAloudButton';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { useAuth } from '../../context/AuthContext';
import { patientApi, queueApi, recordsApi } from '../../lib/api';
import { formatDate } from '../../i18n/formatters';
import {
  Scale,
  Stethoscope,
  AlertOctagon,
  Pill,
  ArrowRight,
  ShieldCheck,
  FileText,
  Eye,
  Droplets,
  Ambulance,
  QrCode,
} from 'lucide-react';

export default function PatientDashboard() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<any | null>(null);
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [showPhoneUpdateModal, setShowPhoneUpdateModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showEmergencyQrModal, setShowEmergencyQrModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadPatientData = async () => {
    try {
      const p = await patientApi.getMe();
      if (p) {
        setPatient(p);
        const [sess, recs] = await Promise.all([
          queueApi.getActiveSession().catch(() => null),
          recordsApi.getPatientRecords(p.id || p.userId).catch(() => []),
        ]);
        setActiveSession(sess);
        setRecords(recs);
      }
    } catch (err) {
      console.warn('Patient data fetch note:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatientData();
    const handleFocus = () => {
      loadPatientData();
    };
    window.addEventListener('focus', handleFocus);
    const interval = setInterval(() => {
      loadPatientData();
    }, 6000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <PageContainer roleName={t('login.roles.patient')}>
        <div className="text-center py-16 text-[13px] text-[#1E293B]">
          {t('patient.loading')}
        </div>
      </PageContainer>
    );
  }

  if (!patient) {
    return (
      <PageContainer roleName={t('login.roles.patient')}>
        <div className="text-center py-16 space-y-4 max-w-md mx-auto">
          <p className="text-[15px] font-semibold text-[#0F172A]">{t('patient.noAccountTitle')}</p>
          <p className="text-[13px] text-[#1E293B]">
            {t('patient.noAccountDesc')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login?mode=register');
              }}
              className="px-4 py-2 bg-[#FF5C00] text-white rounded-md text-[13px] font-semibold hover:bg-[#E04F00] transition-colors border-0 cursor-pointer"
            >
              {t('patient.createAccountBtn')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="px-4 py-2 bg-white text-[#0F172A] border border-[#E5E7EB] rounded-md text-[13px] font-medium hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              {t('patient.signInOtpBtn')}
            </button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const initials = patient.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2);
  const allergies = patient.allergies || [];

  return (
    <PageContainer roleName={t('login.roles.patient')}>
      <div className="space-y-8 font-sans text-left">
        {/* Patient Demographic Banner */}
        <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[#0F172A] flex items-center justify-center font-bold text-[16px] shrink-0">
              {initials}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] sm:text-[24px] leading-tight font-bold text-[#0F172A]">{patient.name}</h1>
                <span className="text-[13px] text-[#1E293B]">
                  {t('patient.bloodGroup')} {patient.bloodGroup || patient.blood_group} &middot; {patient.age} {t('patient.yrs')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#1E293B]">
                <span>{patient.phone}</span>
                <span className="font-mono text-xs text-[#FF5C00]">
                  (UHID: {patient.universalHealthId || patient.universal_health_id || 'ABHA-2026-9021-4412'})
                </span>
                {allergies.length > 0 && (
                  <>
                    <span className="hidden sm:inline">&middot;</span>
                    <span className="text-red-700 font-medium">
                      {t('patient.allergies')}: {allergies.map((a: any) => typeof a === 'string' ? a : a.allergen).join(', ')}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="primary"
              onClick={() => setShowUploadModal(true)}
              className="text-[13px]"
            >
              {t('patient.uploadRecord')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPhoneUpdateModal(true)}
              className="text-[13px]"
            >
              {t('patient.updatePhone')}
            </Button>
            <ReadAloudButton
              compact
              text={`${patient.name}. ${t('patient.bloodGroup')} ${patient.bloodGroup || patient.blood_group}. ${
                allergies.length > 0
                  ? `${t('patient.allergies')}: ${allergies.map((a: any) => (typeof a === 'string' ? a : a.allergen)).join(', ')}`
                  : t('emergency.noAllergies')
              }`}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEmergencyQrModal(true)}
              className="text-[13px] text-red-700 border-red-200 hover:bg-red-50"
            >
              <QrCode className="w-3.5 h-3.5 mr-1.5" />
              {t('emergency.qrButton')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/profile')}
              className="text-[13px]"
            >
              {t('patient.callHistory')}
            </Button>
          </div>
        </Card>

        {/* Current Active Visit Status Card */}
        <VisitStatusCard session={activeSession} />

        {/* 4 Pillars Healthcare Solutions Quick Access for Patients */}
        <div className="space-y-4">
          <div className="border-b border-[#E8ECF3] pb-3">
            <h2 className="text-[18px] font-semibold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#2563EB] shrink-0" />
              <span>{t('patient.servicesTitle')}</span>
            </h2>
            <p className="text-[13.5px] text-[#1E293B] mt-0.5">
              {t('patient.servicesSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {/* Option 1 */}
            <Link to="/pricing-transparency" className="no-underline block h-full lg:col-span-2">
              <Card interactive className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{t('nav.procedurePricing')}</h3>
                    <Scale className="w-4 h-4 text-[#334155]" />
                  </div>
                  <p className="text-[13px] text-[#334155]">
                    {t('patient.cardPricingDesc')}
                  </p>
                </div>
                <div className="mt-3 flex items-center text-[12.5px] font-medium text-[#2563EB] gap-1">
                  <span>{t('patient.cardPricingCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Card>
            </Link>

            {/* Option 2 */}
            <Link to="/live-consulting" className="no-underline block h-full lg:col-span-2">
              <Card interactive className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{t('nav.liveConsulting')}</h3>
                    <Stethoscope className="w-4 h-4 text-[#334155]" />
                  </div>
                  <p className="text-[13px] text-[#334155]">
                    {t('patient.cardLiveDesc')}
                  </p>
                </div>
                <div className="mt-3 flex items-center text-[12.5px] font-medium text-[#2563EB] gap-1">
                  <span>{t('patient.cardLiveCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Card>
            </Link>

            {/* Option 4 */}
            <Link to="/pharmacy-comparison" className="no-underline block h-full lg:col-span-2">
              <Card interactive className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{t('nav.medicinePrices')}</h3>
                    <Pill className="w-4 h-4 text-[#334155]" />
                  </div>
                  <p className="text-[13px] text-[#334155]">
                    {t('patient.cardPharmaDesc')}
                  </p>
                </div>
                <div className="mt-3 flex items-center text-[12.5px] font-medium text-[#2563EB] gap-1">
                  <span>{t('patient.cardPharmaCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Card>
            </Link>

            {/* Option 5 */}
            <Link to="/blood-bank" className="no-underline block h-full lg:col-span-3">
              <Card interactive className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{t('nav.bloodBank')}</h3>
                    <Droplets className="w-4 h-4 text-[#334155]" />
                  </div>
                  <p className="text-[13px] text-[#334155]">
                    {t('patient.cardBloodDesc')}
                  </p>
                </div>
                <div className="mt-3 flex items-center text-[12.5px] font-medium text-[#2563EB] gap-1">
                  <span>{t('patient.cardBloodCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Card>
            </Link>

            {/* Option 6 */}
            <Link to="/ambulance-services" className="no-underline block h-full sm:col-span-2 lg:col-span-3">
              <Card interactive className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{t('solutions.cards.ambulance.title')}</h3>
                    <Ambulance className="w-4 h-4 text-[#334155]" />
                  </div>
                  <p className="text-[13px] text-[#334155]">
                    {t('patient.cardAmbulanceDesc')}
                  </p>
                </div>
                <div className="mt-3 flex items-center text-[12.5px] font-medium text-[#2563EB] gap-1">
                  <span>{t('patient.cardAmbulanceCta')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Card>
            </Link>
          </div>
        </div>

        {/* Longitudinal Records List */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 border-b border-[#E8ECF3] pb-3">
            <div>
              <h2 className="text-[18px] font-semibold text-[#0F172A] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#2563EB] shrink-0" />
                <span>{t('patient.timelineTitle')}</span>
              </h2>
              <p className="text-[13.5px] text-[#1E293B] mt-0.5">{t('patient.timelineSubtitle')}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[12.5px] font-medium text-[#1E293B] bg-white/70 border border-black/8 px-2.5 py-1 rounded-full">
                {t('patient.recordsCount', { count: records.length })}
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowUploadModal(true)}
                className="text-[13px]"
              >
                {t('patient.addRecord')}
              </Button>
            </div>
          </div>

          {records.length === 0 ? (
            <Card className="p-8 text-center text-[13px] text-[#1E293B]">
              {t('patient.noRecords')}
            </Card>
          ) : (
            <Card className="divide-y divide-[#E8ECF3] overflow-hidden">
              {records.map((rec) => (
                <div key={rec.id} className="p-4 space-y-2 hover:bg-white/40 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold text-[#0F172A] min-w-0">
                      <span className="capitalize">{rec.type.replace('_', ' ')}</span>
                      <span className="text-[#1E293B] font-normal">&middot; {rec.hospitalName || rec.hospital_name || t('patient.hospitalFacility')}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedRecord(rec)}
                      className="text-xs flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> {t('common.view')}
                    </Button>
                  </div>

                  <p className="text-[13px] text-[#0F172A] font-medium">{rec.title}</p>

                  <div className="text-[12px] text-[#1E293B] flex flex-wrap items-center gap-3">
                    <span>{t('patient.doctorLabel')}: {rec.doctorName || rec.doctor_name || t('patient.attendingPhysician')}</span>
                    <span>&middot;</span>
                    <span>{rec.createdAt ? formatDate(rec.createdAt, i18n.language) : ''}</span>
                  </div>

                  {(hasPrescriptionDetails(rec) ||
                    (rec.vitals &&
                      (rec.vitals.bloodPressure ||
                        rec.vitals.bp ||
                        rec.vitals.heartRate ||
                        rec.vitals.pulse ||
                        rec.vitals.temperature ||
                        rec.vitals.temp ||
                        rec.vitals.spo2 ||
                        rec.vitals.weight ||
                        rec.vitals.hba1c))) && (
                    <div className="p-2.5 bg-[#F8FAFC] rounded-lg border border-[#E8ECF3] text-12 text-[#1E293B] space-y-2">
                      {rec.vitals &&
                        (rec.vitals.bloodPressure ||
                          rec.vitals.bp ||
                          rec.vitals.heartRate ||
                          rec.vitals.pulse ||
                          rec.vitals.temperature ||
                          rec.vitals.temp ||
                          rec.vitals.spo2 ||
                          rec.vitals.weight ||
                          rec.vitals.hba1c) && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {(rec.vitals.bloodPressure || rec.vitals.bp) && (
                              <div>BP: {rec.vitals.bloodPressure || rec.vitals.bp}</div>
                            )}
                            {(rec.vitals.heartRate || rec.vitals.pulse) && (
                              <div>Pulse: {rec.vitals.heartRate || rec.vitals.pulse} bpm</div>
                            )}
                            {(rec.vitals.temperature || rec.vitals.temp) && (
                              <div>Temp: {rec.vitals.temperature || rec.vitals.temp}°F</div>
                            )}
                            {rec.vitals.spo2 && <div>SpO2: {rec.vitals.spo2}%</div>}
                            {rec.vitals.weight && <div>Weight: {rec.vitals.weight} kg</div>}
                            {rec.vitals.hba1c && <div>HbA1c: {rec.vitals.hba1c}</div>}
                          </div>
                        )}
                      {hasPrescriptionDetails(rec) && (
                        <PrescriptionRecordDetails record={rec} compact />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </Card>
          )}
        </div>

        {/* View Record Details Dialog */}
        {selectedRecord && (
          <RecordDetailPanel
            record={selectedRecord}
            onClose={() => setSelectedRecord(null)}
          />
        )}

        {/* Phone Update Modal */}
        {showPhoneUpdateModal && (
          <Dialog
            isOpen={showPhoneUpdateModal}
            onClose={() => setShowPhoneUpdateModal(false)}
            title="Update Mobile Phone Number"
          >
            <PhoneUpdateForm
              patientId={patient.id}
              currentPhone={patient.phone}
              onPhoneUpdated={(newPhone) => {
                setPatient({ ...patient, phone: newPhone });
                setShowPhoneUpdateModal(false);
              }}
            />
          </Dialog>
        )}

        {/* Emergency QR Code Dialog */}
        {showEmergencyQrModal && (
          <Dialog
            isOpen={showEmergencyQrModal}
            onClose={() => setShowEmergencyQrModal(false)}
            title="Emergency Access QR Card"
          >
            <EmergencyQrCard patient={patient} user={user} compact />
          </Dialog>
        )}

        {/* Patient Document Upload Modal */}
        {showUploadModal && (
          <PatientUploadModal
            isOpen={showUploadModal}
            onClose={() => setShowUploadModal(false)}
            patientId={patient.id || patient.user_id}
            patientName={patient.name}
            onUploadSuccess={loadPatientData}
          />
        )}
      </div>
    </PageContainer>
  );
}
