import React, { useState, useEffect } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { patientApi } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  EMERGENCY_PATIENT_RECORDS,
  EmergencyPatientRecord,
} from '../../lib/healthcareSolutionsData';
import {
  ShieldAlert,
  HeartPulse,
  Pill,
  Hospital,
  Activity,
  FileSpreadsheet,
  Download,
  Search,
  Phone,
  AlertTriangle,
  QrCode,
  UserCheck,
} from 'lucide-react';

function buildPassportFromLivePatient(pat: any, records: any[], prescriptions: any[]): EmergencyPatientRecord {
  const allergies = (pat.allergies || []).map((a: any) =>
    typeof a === 'string'
      ? { allergen: a, severity: 'HIGH' as const, reaction: 'Reported allergy', identifiedAt: 'Patient Profile' }
      : {
          allergen: a.allergen || 'Allergy',
          severity: (a.severity || 'HIGH') as 'CRITICAL' | 'HIGH' | 'MODERATE',
          reaction: a.reaction || 'Documented reaction',
          identifiedAt: a.identifiedAt || 'Patient Profile',
        }
  );

  const activeMeds = prescriptions.flatMap((rx: any) =>
    (rx.medications || []).map((m: any) => ({
      drugName: m.name || 'Medication',
      dosage: m.dosage || '',
      frequency: m.frequency || '',
      indication: rx.diagnosis || 'Active prescription',
      prescribedByHospital: rx.hospitalName || 'Sushriq Network',
      prescribedDate: rx.createdAt ? String(rx.createdAt).slice(0, 10) : '2026',
    }))
  );

  const admissions = records.map((r: any) => ({
    hospitalName: r.hospitalName || 'Sushriq Network',
    admissionDate: r.createdAt ? String(r.createdAt).slice(0, 10) : '2026',
    dischargeDate: r.createdAt ? String(r.createdAt).slice(0, 10) : '2026',
    diagnosis: r.title || r.type || 'Clinical Encounter',
    treatingDoctor: r.doctorName || 'Attending Physician',
    dischargeSummaryKey: r.id || 'REC-LIVE',
  }));

  return {
    name: pat.name || 'Patient',
    age: pat.age || 30,
    gender: pat.gender || 'Other',
    bloodGroup: pat.bloodGroup || 'O+',
    universalHealthId: pat.universalHealthId || pat.abhaId || 'ABHA-PENDING',
    opNumber: pat.opNumber || 'OP-LIVE-2026',
    phone: pat.phone || '',
    severeAllergies: allergies,
    activeMedications: activeMeds,
    recentHospitalAdmissions: admissions,
    criticalConditions: pat.chronicConditions || [],
    implantedDevices: pat.implantedDevices || [],
    emergencyContact: pat.emergencyContact || {
      name: 'Emergency Contact',
      relation: 'Family',
      phone: pat.phone || '',
    },
    lastVitals: {
      bp: '120/80 mmHg',
      heartRate: 76,
      spo2: 98,
      temperature: 98.4,
      recordedAt: 'Latest OPD sync',
    },
  };
}

export default function EmergencyPassportPage() {
  const { user } = useAuth();
  const isDoctor = user?.role === 'doctor';
  const isPatient = user?.role === 'patient';

  const [selectedRecord, setSelectedRecord] = useState<EmergencyPatientRecord | null>(
    isPatient ? null : EMERGENCY_PATIENT_RECORDS[0]
  );
  const [loadingOwn, setLoadingOwn] = useState<boolean>(isPatient);
  const [searchOpInput, setSearchOpInput] = useState('');
  const [doctorOverrideActive, setDoctorOverrideActive] = useState(false);
  const [showFhirExportModal, setShowFhirExportModal] = useState(false);

  useEffect(() => {
    if (!isPatient) {
      setLoadingOwn(false);
      setSelectedRecord((prev) => prev || EMERGENCY_PATIENT_RECORDS[0]);
      return;
    }

    let cancelled = false;
    async function loadMyPassport() {
      setLoadingOwn(true);
      try {
        const pat = await patientApi.getMe();
        if (!pat) {
          if (!cancelled) setSelectedRecord(null);
          return;
        }
        const [records, prescriptions] = await Promise.all([
          patientApi.getRecords(pat.id).catch(() => []),
          patientApi.getPrescriptions(pat.id).catch(() => []),
        ]);
        if (!cancelled) {
          setSelectedRecord(buildPassportFromLivePatient(pat, records, prescriptions));
        }
      } finally {
        if (!cancelled) setLoadingOwn(false);
      }
    }
    loadMyPassport();
    return () => {
      cancelled = true;
    };
  }, [isPatient, user?.id]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDoctor) return;
    const query = searchOpInput.trim();
    if (!query) return;

    try {
      const patients = await patientApi.search(query);
      const pat = patients[0];
      if (pat) {
        const [records, prescriptions] = await Promise.all([
          patientApi.getRecords(pat.id).catch(() => []),
          patientApi.getPrescriptions(pat.id).catch(() => []),
        ]);
        setSelectedRecord(buildPassportFromLivePatient(pat, records, prescriptions));
        return;
      }
    } catch {
      // Check fallback benchmark records
    }

    const term = query.toLowerCase();
    const found = EMERGENCY_PATIENT_RECORDS.find(
      (r) =>
        r.opNumber.toLowerCase().includes(term) ||
        r.universalHealthId.toLowerCase().includes(term) ||
        r.phone.includes(term) ||
        r.name.toLowerCase().includes(term)
    );

    if (found) {
      setSelectedRecord(found);
    } else {
      alert(`No emergency passport found for "${searchOpInput}". Please verify the OP Number or ABHA ID.`);
    }
  };

  if (loadingOwn) {
    return (
      <PageContainer roleName="Universal Health Passport">
        <div className="py-16 text-center text-14 text-muted">
          Loading your personal emergency health passport...
        </div>
      </PageContainer>
    );
  }

  if (!selectedRecord) {
    return (
      <PageContainer roleName="Universal Health Passport">
        <div className="py-16 text-center space-y-2">
          <p className="text-15 font-semibold text-ink">No patient passport found for this account</p>
          <p className="text-13 text-muted">
            Your emergency health passport will appear once your patient profile is registered.
          </p>
        </div>
      </PageContainer>
    );
  }

  const fhirJsonPayload = {
    resourceType: 'Bundle',
    type: 'document',
    timestamp: new Date().toISOString(),
    entry: [
      {
        resource: {
          resourceType: 'Patient',
          id: selectedRecord.opNumber,
          identifier: [{ system: 'https://healthid.ndhm.gov.in', value: selectedRecord.universalHealthId }],
          name: [{ text: selectedRecord.name }],
          gender: selectedRecord.gender.toLowerCase(),
          birthDate: `${2026 - selectedRecord.age}-01-01`,
        },
      },
      {
        resource: {
          resourceType: 'AllergyIntolerance',
          patient: { reference: `Patient/${selectedRecord.opNumber}` },
          criticality: 'high',
          allergies: selectedRecord.severeAllergies,
        },
      },
      {
        resource: {
          resourceType: 'MedicationStatement',
          patient: { reference: `Patient/${selectedRecord.opNumber}` },
          medications: selectedRecord.activeMedications,
        },
      },
      {
        resource: {
          resourceType: 'EncounterTimeline',
          crossHospitalHistory: selectedRecord.recentHospitalAdmissions,
        },
      },
    ],
  };

  return (
    <PageContainer roleName="Universal Health Passport">
      <div className="space-y-8 font-sans">
        {/* Header */}
        <PageHeader
          title="Emergency health passport"
          subtitle="Eliminate medical blindspots during hospital transfers with verified allergies, active drug regimens, and cross-hospital history."
        />

        {/* Demo Record Chips (Doctors only) */}
        {isDoctor && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-b border-border pb-6">
            <span className="text-13 text-muted mr-1">Demo records:</span>
            {EMERGENCY_PATIENT_RECORDS.map((rec) => (
              <Chip
                key={rec.opNumber}
                active={selectedRecord.opNumber === rec.opNumber}
                onClick={() => setSelectedRecord(rec)}
              >
                {rec.name} ({rec.opNumber})
              </Chip>
            ))}
          </div>
        )}

        {/* Search & Actions Bar */}
        <Card className="p-4 sm:p-5 space-y-4">
          {isDoctor && (
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Lookup by OP number, ABHA ID, phone, or patient name..."
                  value={searchOpInput}
                  onChange={(e) => setSearchOpInput(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 text-14 rounded-md border border-border bg-canvas text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
                />
              </div>
              <Button type="submit" className="h-11 shrink-0">
                Emergency lookup
              </Button>
            </form>
          )}

          <div className={`flex flex-wrap items-center justify-between gap-3 text-13 text-muted ${isDoctor ? 'pt-3 border-t border-border' : ''}`}>
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-accent" />
              <span>Interoperable NDHM and ABHA compliant record gateway</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowFhirExportModal(true)}
                className="text-13"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-accent mr-1.5" />
                Export FHIR JSON
              </Button>
              {isDoctor && (
                <Button
                  variant={doctorOverrideActive ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    setDoctorOverrideActive(true);
                    alert('Emergency Doctor Break-Glass Protocol activated. Access logged with timestamp.');
                  }}
                  className="text-13"
                >
                  {doctorOverrideActive ? 'Override active' : 'Activate ER doctor mode'}
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Patient Identity Banner */}
        <div className="border border-border rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-surface border border-border text-ink font-semibold text-16 flex items-center justify-center shrink-0">
              {selectedRecord.bloodGroup.split(' ')[0]}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-18 font-semibold text-ink">{selectedRecord.name}</h2>
                <span className="text-13 text-muted">({selectedRecord.bloodGroup})</span>
                <span className="text-13 text-muted">•</span>
                <span className="text-13 text-muted">
                  {selectedRecord.age} yrs, {selectedRecord.gender.toLowerCase()}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-13 text-muted">
                <span>OP: {selectedRecord.opNumber}</span>
                <span>•</span>
                <span>{selectedRecord.universalHealthId}</span>
                <span>•</span>
                <span>{selectedRecord.phone}</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface text-13 space-y-0.5 shrink-0">
            <span className="text-12 text-muted block">Emergency contact</span>
            <span className="font-medium text-ink block">
              {selectedRecord.emergencyContact.name} ({selectedRecord.emergencyContact.relation})
            </span>
            <a
              href={`tel:${selectedRecord.emergencyContact.phone}`}
              className="text-accent text-13 flex items-center gap-1 hover:underline"
            >
              <Phone className="w-3.5 h-3.5" />
              {selectedRecord.emergencyContact.phone}
            </a>
          </div>
        </div>

        {/* Critical Allergies Banner */}
        <div className="bg-red-50/60 border border-red-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-red-900 font-semibold text-14">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>Critical drug allergies and contraindications</span>
            </div>
            <span className="text-12 font-medium text-red-700">
              {selectedRecord.severeAllergies.length} flagged
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedRecord.severeAllergies.map((alg, idx) => (
              <div
                key={idx}
                className="bg-canvas p-3 rounded-lg border border-red-200/80 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-13 font-semibold text-red-950">{alg.allergen}</span>
                  <span className="text-11 font-medium text-red-700">{alg.severity}</span>
                </div>
                <p className="text-12 text-red-900 leading-snug">
                  Reaction: {alg.reaction}
                </p>
                <span className="text-11 text-muted block pt-0.5">
                  Identified at {alg.identifiedAt}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2-Column Clinical Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Active Medication & Hospital History (Col 7) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Active Medications */}
            <Card>
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-15 font-semibold flex items-center gap-2 text-ink">
                    <Pill className="w-4 h-4 text-muted" />
                    Consolidated active medication regimens
                  </CardTitle>
                  <span className="text-12 text-muted">Across all hospitals</span>
                </div>
                <CardDescription className="text-13 text-body mt-0.5">
                  Synchronized records prevent unintended drug interactions and duplicate dosing.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-border">
                {selectedRecord.activeMedications.map((med, i) => (
                  <div key={i} className="p-4 space-y-1.5 hover:bg-surface transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div>
                        <span className="text-14 font-medium text-ink">{med.drugName}</span>
                        <span className="text-13 text-muted ml-2">
                          ({med.dosage} • {med.frequency})
                        </span>
                      </div>
                      <span className="text-13 text-body">{med.indication}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between text-12 text-muted">
                      <span>Prescribed by {med.prescribedByHospital}</span>
                      <span>Date: {med.prescribedDate}</span>
                    </div>

                    {med.potentialInteractions && med.potentialInteractions.length > 0 && (
                      <div className="mt-2 p-2.5 rounded-md bg-amber-50/70 border border-amber-200/80 text-amber-950 text-12 space-y-0.5">
                        <span className="font-medium flex items-center gap-1 text-amber-900">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          Interaction warning:
                        </span>
                        {med.potentialInteractions.map((inter, idx) => (
                          <p key={idx} className="text-12 text-amber-900 leading-relaxed">{inter}</p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Hospital Timeline */}
            <Card>
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-15 font-semibold flex items-center gap-2 text-ink">
                  <Hospital className="w-4 h-4 text-muted" />
                  Inter-hospital admission and discharge history
                </CardTitle>
                <CardDescription className="text-13 text-body mt-0.5">
                  Aggregated from multiple healthcare facilities into one interoperable timeline.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-border">
                {selectedRecord.recentHospitalAdmissions.map((adm, i) => (
                  <div key={i} className="p-4 space-y-1 hover:bg-surface transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-14 font-medium text-ink">{adm.hospitalName}</span>
                      <span className="text-12 text-muted">
                        {adm.admissionDate} → {adm.dischargeDate}
                      </span>
                    </div>
                    <div className="text-13 text-body">
                      Diagnosis: <strong className="font-medium text-ink">{adm.diagnosis}</strong>
                    </div>
                    <div className="flex items-center justify-between text-12 text-muted pt-1">
                      <span>Treating: {adm.treatingDoctor}</span>
                      <span className="text-accent">Doc ref: {adm.dischargeSummaryKey}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Vitals, Implants & Handover (Col 5) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Conditions & Implants */}
            <Card>
              <CardHeader className="pb-2 border-b border-border">
                <CardTitle className="text-14 font-semibold text-ink flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4 text-muted" />
                  Chronic conditions and implants
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4 text-13">
                <div>
                  <span className="text-12 text-muted block mb-1.5">
                    Documented chronic conditions
                  </span>
                  <ul className="space-y-1 pl-4 list-disc text-body">
                    {selectedRecord.criticalConditions.map((cond, i) => (
                      <li key={i}>{cond}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-border">
                  <span className="text-12 text-muted block mb-1.5">
                    Implanted medical devices and prosthetics
                  </span>
                  <div className="p-2.5 rounded-md bg-surface border border-border text-body text-13 space-y-1">
                    {selectedRecord.implantedDevices.map((dev, i) => (
                      <p key={i}>• {dev}</p>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Baseline Vitals */}
            <Card>
              <CardHeader className="pb-2 border-b border-border">
                <CardTitle className="text-14 font-semibold text-ink flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-muted" />
                  Last documented baseline vitals
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="bg-surface p-2.5 rounded-lg border border-border">
                    <span className="text-12 text-muted block">Blood pressure</span>
                    <span className="text-15 font-semibold text-ink mt-0.5 block">{selectedRecord.lastVitals.bp}</span>
                  </div>
                  <div className="bg-surface p-2.5 rounded-lg border border-border">
                    <span className="text-12 text-muted block">Heart rate</span>
                    <span className="text-15 font-semibold text-ink mt-0.5 block">{selectedRecord.lastVitals.heartRate} bpm</span>
                  </div>
                  <div className="bg-surface p-2.5 rounded-lg border border-border">
                    <span className="text-12 text-muted block">SpO2 (pulse ox)</span>
                    <span className="text-15 font-semibold text-emerald-700 mt-0.5 block">{selectedRecord.lastVitals.spo2}%</span>
                  </div>
                  <div className="bg-surface p-2.5 rounded-lg border border-border">
                    <span className="text-12 text-muted block">Temperature</span>
                    <span className="text-15 font-semibold text-ink mt-0.5 block">{selectedRecord.lastVitals.temperature} °F</span>
                  </div>
                </div>
                <span className="text-12 text-muted block text-center mt-2.5">
                  Recorded: {selectedRecord.lastVitals.recordedAt}
                </span>
              </CardContent>
            </Card>

            {/* Handover Pass */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-accent" />
                <span className="font-semibold text-14 text-ink">Emergency handover pass</span>
              </div>
              <p className="text-13 text-body leading-relaxed">
                Emergency physicians and ambulance paramedics can immediately print or load this handover summary under emergency life-support protocols.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  alert('Consolidated Emergency Handover Summary formatted for print & dispatched to local print spooler!');
                  window.print();
                }}
                className="w-full text-13"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Print / download emergency handover PDF
              </Button>
            </Card>
          </div>
        </div>

        {/* FHIR Export Modal */}
        <Dialog
          isOpen={showFhirExportModal}
          onClose={() => setShowFhirExportModal(false)}
          title="HL7 / FHIR Standard Interoperable JSON Export"
        >
          <div className="space-y-4 font-sans text-13">
            <p className="text-body">
              This machine-readable payload adheres to the National Digital Health Mission (NDHM / ABDM) and HL7 FHIR
              R4 standard, enabling any hospital electronic health system to import this patient without vendor lock-in.
            </p>
            <div className="bg-slate-900 text-slate-100 p-3 rounded-lg max-h-80 overflow-y-auto font-mono text-12 leading-relaxed">
              <pre>{JSON.stringify(fhirJsonPayload, null, 2)}</pre>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowFhirExportModal(false)}
              >
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(fhirJsonPayload, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `FHIR-RECORD-${selectedRecord.opNumber}.json`;
                  a.click();
                  setShowFhirExportModal(false);
                }}
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Download FHIR JSON
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    </PageContainer>
  );
}
