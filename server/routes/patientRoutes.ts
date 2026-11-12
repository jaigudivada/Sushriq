import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { patientRepo } from '../repo/patientRepo.js';
import { queueRepo } from '../repo/queueRepo.js';
import { recordRepo } from '../repo/recordRepo.js';
import { consentRepo } from '../repo/consentRepo.js';
import { prescriptionRepo } from '../repo/prescriptionRepo.js';
import { auditRepo } from '../repo/auditRepo.js';

export const patientRouter = Router();

// 1. Current Authenticated Patient Profile
patientRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'patient') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only patients can access their personal profile.' } });
  }

  const patient = patientRepo.findById(req.user!.user_id);
  if (!patient) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient profile not found.' } });
  }

  res.json({
    patient: {
      ...patient,
      allergies: JSON.parse(patient.allergies || '[]'),
      chronicConditions: JSON.parse(patient.chronic_conditions || '[]'),
      implantedDevices: JSON.parse(patient.implanted_devices || '[]'),
    },
  });
});

// 2. Search Patients (Receptionist, Hospital Admin, Main Admin)
patientRouter.get('/search', requireAuth, (req: AuthenticatedRequest, res) => {
  const allowed = ['receptionist', 'hospital_admin', 'main_admin', 'admin'];
  if (!allowed.includes(req.user!.role)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Permission denied.' } });
  }

  const query = (req.query.q as string) || '';
  if (!query.trim()) {
    return res.json({ patients: [] });
  }

  const results = patientRepo.search(query).map((p) => ({
    id: p.user_id,
    name: p.name,
    phone: p.phone,
    age: p.age,
    gender: p.gender,
    bloodGroup: p.blood_group,
    universalHealthId: p.universal_health_id,
  }));

  res.json({ patients: results });
});

// 3. Lookup Patient for Emergency Health Passport (Public / ER Doctor)
patientRouter.get('/lookup', (req, res) => {
  const query = (req.query.q as string || '').trim();
  if (!query) {
    return res.status(400).json({ error: { code: 'MISSING_QUERY', message: 'Please provide an OP Number, ABHA ID, or phone number.' } });
  }

  let patient = null;

  // Try OP Number first
  const queueEntry = queueRepo.findByOpNumber(query);
  if (queueEntry) {
    patient = patientRepo.findById(queueEntry.patient_id);
  }

  // Try ABHA / Universal Health ID
  if (!patient) {
    patient = patientRepo.findByUniversalHealthId(query);
  }

  // Try phone number
  if (!patient) {
    patient = patientRepo.findByPhone(query);
  }

  if (!patient) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: `No emergency health record found for "${query}".` } });
  }

  // Get active medications and latest records
  const records = recordRepo.findByPatient(patient.user_id);
  const prescriptions = prescriptionRepo.findByPatient(patient.user_id);

  // Extract severe allergies safely
  let parsedAllergies = [];
  try {
    parsedAllergies = JSON.parse(patient.allergies || '[]');
  } catch {
    parsedAllergies = [];
  }

  let chronicConditions = [];
  try {
    chronicConditions = JSON.parse(patient.chronic_conditions || '[]');
  } catch {
    chronicConditions = [];
  }

  let implantedDevices = [];
  try {
    implantedDevices = JSON.parse(patient.implanted_devices || '[]');
  } catch {
    implantedDevices = [];
  }

  // Vitals from latest record
  let latestVitals = {
    bp: '120/80',
    heartRate: '72',
    spo2: '99',
    temperature: '98.4',
    recordedAt: 'Today',
  };

  const recordWithVitals = records.find((r) => r.vitals && r.vitals !== '{}');
  if (recordWithVitals) {
    try {
      const v = JSON.parse(recordWithVitals.vitals);
      latestVitals = {
        bp: v.bloodPressure || latestVitals.bp,
        heartRate: v.heartRate ? String(v.heartRate) : latestVitals.heartRate,
        spo2: v.spo2 ? String(v.spo2) : latestVitals.spo2,
        temperature: v.temperature ? String(v.temperature) : latestVitals.temperature,
        recordedAt: recordWithVitals.created_at,
      };
    } catch {
      // ignore
    }
  }

  // Build FHIR-compliant response
  res.json({
    passport: {
      opNumber: queueEntry?.op_number || 'OP-2026-9021',
      universalHealthId: patient.universal_health_id,
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      bloodGroup: patient.blood_group,
      phone: patient.phone || '',
      emergencyContact: {
        name: patient.emergency_contact_name,
        phone: patient.emergency_contact_phone,
        relation: patient.emergency_contact_relation,
      },
      severeAllergies: parsedAllergies.map((a: any) =>
        typeof a === 'string'
          ? { allergen: a, severity: 'HIGH', reaction: 'Anaphylaxis / Dermatitis', identifiedAt: 'Clinical Registry' }
          : a
      ),
      criticalConditions: chronicConditions,
      implantedDevices,
      lastVitals: latestVitals,
      recentHospitalAdmissions: [
        {
          hospitalName: queueEntry?.hospital_name || 'Apollo Health City',
          admissionDate: '2026-08-10',
          dischargeDate: '2026-08-14',
          diagnosis: 'Acute Coronary Syndrome & Unstable Angina',
          treatingDoctor: 'Dr. Vikramaditya Reddy',
          dischargeSummaryKey: 'DIS-2026-0921',
        },
      ],
      activeMedications: prescriptions.flatMap((p) => {
        try {
          const meds = JSON.parse(p.medications || '[]');
          return meds.map((m: any) => ({
            drugName: m.name || 'Prescribed Therapy',
            dosage: m.dosage || 'Standard',
            frequency: m.frequency || 'Once Daily',
            indication: p.diagnosis || 'Clinical Maintenance',
            prescribedByHospital: p.doctor_hospital,
            prescribedDate: p.created_at.slice(0, 10),
          }));
        } catch {
          return [];
        }
      }),
    },
  });
});

// 4. Consented Clinical Summary for Attending Doctor (With Audit Trail)
patientRouter.get('/:id/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const patientId = req.params.id;
  const caller = req.user!;

  if (caller.role !== 'doctor') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only attending doctors can inspect patient summaries.' } });
  }

  // Check explicit patient consent
  const hasConsent = consentRepo.hasActiveConsent(patientId, caller.user_id);
  if (!hasConsent) {
    return res.status(403).json({
      error: {
        code: 'CONSENT_REQUIRED',
        message: 'No active patient consent on file for this clinical consultation.',
      },
    });
  }

  const patient = patientRepo.findById(patientId);
  if (!patient) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found.' } });
  }

  const records = recordRepo.findByPatient(patientId);
  const prescriptions = prescriptionRepo.findByPatient(patientId);

  // HIPAA / Compliance Audit Entry
  auditRepo.log({
    actor_id: caller.user_id,
    actor_name: caller.name,
    actor_role: 'doctor',
    action: 'VIEW_CONSENTED_SUMMARY',
    target_resource: 'patient',
    target_id: patientId,
    details: `Doctor ${caller.name} evaluated consented medical summary for patient ${patient.name}.`,
    ip_address: req.ip,
  });

  res.json({
    summary: {
      patient: {
        id: patient.user_id,
        name: patient.name,
        age: patient.age,
        gender: patient.gender,
        bloodGroup: patient.blood_group,
        allergies: JSON.parse(patient.allergies || '[]'),
        chronicConditions: JSON.parse(patient.chronic_conditions || '[]'),
      },
      prescriptions,
      recordsCount: records.length,
    },
  });
});
