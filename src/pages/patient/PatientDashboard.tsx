import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageContainer } from '../../components/layout/PageContainer';
import { VisitStatusCard } from '../../components/patient/VisitStatusCard';
import { PhoneUpdateForm } from '../../components/patient/PhoneUpdateForm';
import { PatientUploadModal } from '../../components/patient/PatientUploadModal';
import { RecordDetailPanel } from '../../components/patient/RecordDetailPanel';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { useAuth } from '../../context/AuthContext';
import { patientApi, queueApi, recordsApi } from '../../lib/api';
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
} from 'lucide-react';

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<any | null>(null);
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [showPhoneUpdateModal, setShowPhoneUpdateModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadPatientData = async () => {
    try {
      const p = await patientApi.getMe();
      if (p) {
        setPatient(p);
        const [sess, recs] = await Promise.all([
          queueApi.getActiveSession().catch(() => null),
          recordsApi.getPatientRecords(p.id || p.user_id).catch(() => []),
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
      <PageContainer roleName="Patient">
        <div className="text-center py-16 text-13 text-[#64748B]">
          Loading patient health passport...
        </div>
      </PageContainer>
    );
  }

  if (!patient) {
    return (
      <PageContainer roleName="Patient">
        <div className="text-center py-16 space-y-4 max-w-md mx-auto">
          <p className="text-15 font-semibold text-[#0F172A]">No patient account found</p>
          <p className="text-13 text-[#64748B]">
            Your profile is not registered yet. Create your patient account with your details or sign in with a registered mobile number.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login?mode=register');
              }}
              className="px-4 py-2 bg-[#FF5C00] text-white rounded-md text-13 font-semibold hover:bg-[#E04F00] transition-colors border-0 cursor-pointer"
            >
              Create patient account
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="px-4 py-2 bg-white text-[#0F172A] border border-[#E5E7EB] rounded-md text-13 font-medium hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              Sign in with mobile OTP
            </button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const initials = patient.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2);
  const allergies = patient.allergies || [];

  return (
    <PageContainer roleName="Patient">
      <div className="space-y-8 font-sans text-left">
        {/* Patient Demographic Banner */}
        <div className="border border-[#E8ECF3] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[#0F172A] flex items-center justify-center font-bold text-16 shrink-0">
              {initials}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-18 font-semibold text-[#0F172A]">{patient.name}</h1>
                <span className="text-13 text-[#64748B]">
                  Blood group {patient.bloodGroup || patient.blood_group} &middot; {patient.age} yrs
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-13 text-[#64748B]">
                <span>{patient.phone}</span>
                <span className="font-mono text-xs text-[#FF5C00]">
                  (UHID: {patient.universalHealthId || patient.universal_health_id || 'ABHA-2026-9021-4412'})
                </span>
                {allergies.length > 0 && (
                  <>
                    <span>&middot;</span>
                    <span className="text-red-700 font-medium">
                      Allergies: {allergies.map((a: any) => typeof a === 'string' ? a : a.allergen).join(', ')}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="primary"
              onClick={() => setShowUploadModal(true)}
              className="text-13"
            >
              Upload record
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPhoneUpdateModal(true)}
              className="text-13"
            >
              Update phone
            </Button>
          </div>
        </div>

        {/* Current Active Visit Status Card */}
        <VisitStatusCard session={activeSession} />

        {/* 4 Pillars Healthcare Solutions Quick Access for Patients */}
        <div className="space-y-4">
          <div className="border-b border-[#E8ECF3] pb-3">
            <h2 className="text-15 font-semibold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              <span>Patient transparency and care services</span>
            </h2>
            <p className="text-13 text-[#64748B] mt-0.5">
              Direct access to hospital price benchmarks, regional tele-specialists, emergency passport, and medicine prices.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Option 1 */}
            <Link
              to="/pricing-transparency"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Procedure pricing</h3>
                <Scale className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Standardized surgery rates, hospital tiers, and bill item price-gouging auditor.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>Check prices</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Option 2 */}
            <Link
              to="/tele-specialists"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Tier-2/3 specialists</h3>
                <Stethoscope className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Direct tele-consults with metro super-specialists in minutes, eliminating long travel.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>Book slot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Option 3 */}
            <Link
              to="/emergency-passport"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Emergency passport</h3>
                <AlertOctagon className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Unified cross-hospital allergy alerts, active medications, and FHIR export.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>View passport</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Option 4 */}
            <Link
              to="/pharmacy-comparison"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Medicine prices</h3>
                <Pill className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Real-time pharmacy comparison and bioequivalent generic alternatives saving 70-90%.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>Compare prices</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Option 5 */}
            <Link
              to="/blood-bank"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Blood bank</h3>
                <Droplets className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Search blood bank stock by city, donate blood, or request from registered donors.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>Find or donate</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Option 6 */}
            <Link
              to="/ambulance-services"
              className="p-4 bg-white rounded-xl border border-[#E8ECF3] hover:border-blue-300 hover:bg-[#F8FAFC] transition-colors no-underline block shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-14 font-semibold text-[#0F172A]">Ambulance services</h3>
                <Ambulance className="w-4 h-4 text-[#94A3B8]" />
              </div>
              <p className="text-13 text-[#64748B] line-clamp-2">
                Local hospital ambulances or private inter-city ICU ambulances for long transfers.
              </p>
              <div className="mt-3 flex items-center text-12 font-medium text-[#2563EB] gap-1">
                <span>Dispatch ambulance</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </div>
        </div>

        {/* Longitudinal Records List */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8ECF3] pb-3 gap-2">
            <div>
              <h2 className="text-15 font-semibold text-[#0F172A]">Personal health records timeline</h2>
              <p className="text-13 text-[#64748B]">Longitudinal consultations and clinical summaries.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowUploadModal(true)}
                className="text-13"
              >
                Add record
              </Button>
              <span className="text-13 text-[#64748B]">{records.length} records</span>
            </div>
          </div>

          {records.length === 0 ? (
            <Card className="p-8 text-center text-13 text-[#64748B] bg-white border-[#E8ECF3]">
              No health records uploaded yet. Your clinical records will appear here after consultation check-in.
            </Card>
          ) : (
            <div className="border border-[#E8ECF3] rounded-xl divide-y divide-[#E8ECF3] overflow-hidden bg-white shadow-sm">
              {records.map((rec) => (
                <div key={rec.id} className="p-4 space-y-2 hover:bg-[#F8FAFC] transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-13 font-semibold text-[#0F172A]">
                      <span className="capitalize">{rec.type.replace('_', ' ')}</span>
                      <span className="text-[#64748B] font-normal">&middot; {rec.hospitalName || rec.hospital_name || 'Hospital Facility'}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedRecord(rec)}
                      className="text-xs flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </Button>
                  </div>

                  <p className="text-13 text-[#0F172A] font-medium">{rec.title}</p>

                  <div className="text-12 text-[#64748B] flex items-center gap-3">
                    <span>Doctor: {rec.doctorName || rec.doctor_name || 'Attending Physician'}</span>
                    <span>&middot;</span>
                    <span>Date: {rec.createdAt ? new Date(rec.createdAt).toLocaleDateString() : 'Recent'}</span>
                  </div>

                  {rec.vitals && (
                    <div className="p-2.5 bg-[#F8FAFC] rounded-lg border border-[#E8ECF3] text-12 text-[#475569] grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {rec.vitals.bloodPressure && <div>BP: {rec.vitals.bloodPressure}</div>}
                      {rec.vitals.heartRate && <div>Pulse: {rec.vitals.heartRate} bpm</div>}
                      {rec.vitals.temperature && <div>Temp: {rec.vitals.temperature}°F</div>}
                      {rec.vitals.spo2 && <div>SpO2: {rec.vitals.spo2}%</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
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
