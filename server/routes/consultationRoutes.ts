import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { consultationRepo } from '../repo/consultationRepo.js';
import { consentRepo } from '../repo/consentRepo.js';
import { messageRepo } from '../repo/messageRepo.js';
import { prescriptionRepo } from '../repo/prescriptionRepo.js';
import { recordRepo } from '../repo/recordRepo.js';
import { doctorRepo } from '../repo/doctorRepo.js';
import { patientRepo } from '../repo/patientRepo.js';
import { auditRepo } from '../repo/auditRepo.js';
import { db } from '../db.js';

export const consultationRouter = Router();

// 1. Patient Requests Tele-Consultation (With Consent Grant)
const requestConsultationSchema = z.object({
  doctorId: z.string(),
  consentScope: z.string().default('summary_and_prescriptions'),
});

consultationRouter.post('/request', requireAuth, validateBody(requestConsultationSchema), (req: AuthenticatedRequest, res) => {
  const patientId = req.user!.user_id;
  const { doctorId, consentScope } = req.body;

  if (req.user!.role !== 'patient') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only registered patients can initiate tele-consultation requests.' } });
  }

  const doctor = doctorRepo.findFullProfile(doctorId);
  if (!doctor || !doctor.tele_enabled) {
    return res.status(400).json({ error: { code: 'DOCTOR_UNAVAILABLE', message: 'Selected doctor is not available for tele-consultations.' } });
  }

  // Check if doctor is online
  if (!doctor.is_online || !doctor.is_available) {
    return res.status(400).json({ error: { code: 'DOCTOR_OFFLINE', message: 'The doctor is currently offline or in another consultation.' } });
  }

  const consultationId = `tele-${Date.now()}`;

  // 1. Create consultation in requested state
  consultationRepo.create({
    id: consultationId,
    patient_id: patientId,
    doctor_id: doctorId,
    status: 'requested',
  });

  // 2. Grant temporary consent for this consultation (expires in 2 hours)
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  consentRepo.create({
    id: `consent-${Date.now()}`,
    patient_id: patientId,
    doctor_id: doctorId,
    consultation_id: consultationId,
    scope: consentScope,
    expires_at: expiresAt,
  });

  const created = consultationRepo.findById(consultationId);

  auditRepo.log({
    actor_id: patientId,
    actor_name: req.user!.name,
    actor_role: 'patient',
    action: 'REQUEST_CONSULTATION',
    target_resource: 'consultations',
    target_id: consultationId,
    details: `Patient requested tele-consultation with Dr. ${doctor.name} and granted clinical consent.`,
    ip_address: req.ip,
  });

  res.status(201).json({
    message: 'Consultation requested. Ringing doctor desk...',
    consultation: created,
  });
});

// 2. Get Consultation Details
consultationRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation session not found.' } });
  }

  // Caller must be either patient or doctor of this consultation
  const callerId = req.user!.user_id;
  if (callerId !== consultation.patient_id && callerId !== consultation.doctor_id && req.user!.role !== 'admin' && req.user!.role !== 'main_admin') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to this consultation room.' } });
  }

  res.json({ consultation });
});

// 3. Doctor Accepts Consultation
consultationRouter.post('/:id/accept', requireAuth, (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  if (req.user!.user_id !== consultation.doctor_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the requested doctor can accept this consultation.' } });
  }

  consultationRepo.setStatus(consultation.id, 'accepted');

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: 'doctor',
    action: 'ACCEPT_CONSULTATION',
    target_resource: 'consultations',
    target_id: consultation.id,
    details: `Dr. ${req.user!.name} accepted tele-consultation ${consultation.id}.`,
    ip_address: req.ip,
  });

  res.json({ message: 'Consultation accepted.', consultationId: consultation.id });
});

// 4. Doctor Declines Consultation
consultationRouter.post('/:id/decline', requireAuth, (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  if (req.user!.user_id !== consultation.doctor_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the requested doctor can decline this consultation.' } });
  }

  consultationRepo.setStatus(consultation.id, 'declined');
  consentRepo.revokeForConsultation(consultation.id);

  db.prepare(`
    INSERT INTO call_history (
      id, consultation_id, patient_id, patient_name, doctor_id, doctor_name,
      started_at, accepted_at, ended_at, duration_seconds, status, prescription_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, datetime('now'), 0, 'declined', NULL)
    ON CONFLICT(consultation_id) DO UPDATE SET
      ended_at = excluded.ended_at,
      status = 'declined'
  `).run(
    `call-${consultation.id}`,
    consultation.id,
    consultation.patient_id,
    consultation.patient_name || 'Patient',
    consultation.doctor_id,
    consultation.doctor_name || 'Doctor',
    consultation.requested_at || new Date().toISOString()
  );

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: 'doctor',
    action: 'DECLINE_CONSULTATION',
    target_resource: 'consultations',
    target_id: consultation.id,
    details: `Dr. ${req.user!.name} declined tele-consultation ${consultation.id}.`,
    ip_address: req.ip,
  });

  res.json({ message: 'Consultation declined.' });
});

// 5. End Consultation (Doctor or Patient)
consultationRouter.post('/:id/end', requireAuth, (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  const callerId = req.user!.user_id;
  if (callerId !== consultation.patient_id && callerId !== consultation.doctor_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
  }

  const wasDeclined = consultation.status === 'declined';
  if (!wasDeclined) {
    consultationRepo.setStatus(consultation.id, 'ended');
  }
  consentRepo.revokeForConsultation(consultation.id);

  const updated = consultationRepo.findById(consultation.id);
  const durationSeconds = updated?.duration_seconds || 0;
  const rx = db.prepare('SELECT rx_number, diagnosis, medications FROM prescriptions WHERE consultation_id = ?').get(consultation.id) as any;

  db.prepare(`
    INSERT INTO call_history (
      id, consultation_id, patient_id, patient_name, doctor_id, doctor_name,
      started_at, accepted_at, ended_at, duration_seconds, status, prescription_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, ?)
    ON CONFLICT(consultation_id) DO UPDATE SET
      ended_at = excluded.ended_at,
      duration_seconds = excluded.duration_seconds,
      status = excluded.status,
      prescription_json = COALESCE(excluded.prescription_json, call_history.prescription_json)
  `).run(
    `call-${consultation.id}`,
    consultation.id,
    consultation.patient_id,
    consultation.patient_name || 'Patient',
    consultation.doctor_id,
    consultation.doctor_name || 'Doctor',
    consultation.requested_at || new Date().toISOString(),
    consultation.accepted_at || null,
    durationSeconds,
    consultation.accepted_at ? 'accepted' : wasDeclined ? 'declined' : 'missed',
    rx ? JSON.stringify(rx) : null
  );

  auditRepo.log({
    actor_id: callerId,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'END_CONSULTATION',
    target_resource: 'consultations',
    target_id: consultation.id,
    details: `Consultation concluded by ${req.user!.name}. Duration: ${durationSeconds}s. Consent revoked.`,
    ip_address: req.ip,
  });

  res.json({
    message: 'Consultation ended.',
    durationSeconds,
  });
});

// 5b. Call History for Current Authenticated Patient or Doctor
consultationRouter.get('/history/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.user_id;
  const role = req.user!.role;
  const rows =
    role === 'doctor'
      ? db.prepare('SELECT * FROM call_history WHERE doctor_id = ? ORDER BY started_at DESC').all(uid)
      : role === 'patient'
      ? db.prepare('SELECT * FROM call_history WHERE patient_id = ? ORDER BY started_at DESC').all(uid)
      : [];
  res.json({ history: rows });
});

// 6. Get Chat Messages
consultationRouter.get('/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  const messages = messageRepo.findByConsultation(req.params.id);
  res.json({ messages });
});

// 7. Post Chat Message (REST Fallback for WebSocket)
const postMessageSchema = z.object({
  content: z.string().min(1),
});

consultationRouter.post('/:id/messages', requireAuth, validateBody(postMessageSchema), (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  const id = `msg-${Date.now()}`;
  messageRepo.create({
    id,
    consultation_id: consultation.id,
    sender_id: req.user!.user_id,
    sender_role: req.user!.role,
    sender_name: req.user!.name,
    content: req.body.content.trim(),
  });

  res.status(201).json({ id, content: req.body.content.trim() });
});

// 8. Doctor Generates Post-Consultation Prescription
const prescriptionSchema = z.object({
  diagnosis: z.string().min(2),
  medications: z.array(
    z.object({
      name: z.string().min(1),
      dosage: z.string().min(1),
      frequency: z.string().min(1),
      duration: z.string().min(1),
      instructions: z.string().optional(),
    })
  ),
  advice: z.string().optional(),
  followUpDate: z.string().optional(),
});

consultationRouter.post('/:id/prescription', requireAuth, validateBody(prescriptionSchema), (req: AuthenticatedRequest, res) => {
  const consultation = consultationRepo.findById(req.params.id);
  if (!consultation) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Consultation not found.' } });
  }

  if (req.user!.user_id !== consultation.doctor_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only attending physician can generate prescription.' } });
  }

  const id = `rx-${Date.now()}`;
  const rxNumber = prescriptionRepo.generateNextRxNumber();

  prescriptionRepo.create({
    id,
    consultation_id: consultation.id,
    patient_id: consultation.patient_id,
    doctor_id: consultation.doctor_id,
    rx_number: rxNumber,
    diagnosis: req.body.diagnosis.trim(),
    medications: JSON.stringify(req.body.medications),
    advice: req.body.advice || '',
    follow_up_date: req.body.followUpDate || null,
  });

  // Also insert into records table so it is listed in clinical records timeline
  recordRepo.create({
    id: `rec-${id}`,
    patient_id: consultation.patient_id,
    type: 'prescription',
    title: `Tele-consultation e-Rx (${rxNumber}): ${req.body.diagnosis}`,
    hospital_name: consultation.doctor_hospital || 'Sushriq Virtual Tele-Clinic',
    doctor_name: consultation.doctor_name,
    vitals: JSON.stringify({
      rxNumber,
      diagnosis: req.body.diagnosis.trim(),
      medications: req.body.medications,
      medicationsCount: req.body.medications.length,
      medicationsSummary: req.body.medications
        .map((m: any) => [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
        .join(', '),
      ...(req.body.advice ? { advice: req.body.advice } : {}),
      ...(req.body.followUpDate ? { followUpDate: req.body.followUpDate } : {}),
    }),
    file_path: null,
    file_name: null,
    created_by: consultation.doctor_id,
  });

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: 'doctor',
    action: 'CREATE_PRESCRIPTION',
    target_resource: 'prescriptions',
    target_id: id,
    details: `Doctor issued e-prescription ${rxNumber} for patient ${consultation.patient_name}.`,
    ip_address: req.ip,
  });

  res.status(201).json({
    message: 'e-Prescription created successfully.',
    rxNumber,
    prescriptionId: id,
  });
});
