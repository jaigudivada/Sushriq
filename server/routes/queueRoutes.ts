import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { queueRepo } from '../repo/queueRepo.js';
import { patientRepo } from '../repo/patientRepo.js';
import { hospitalRepo } from '../repo/hospitalRepo.js';
import { auditRepo } from '../repo/auditRepo.js';

export const queueRouter = Router();

// 1. Hospital OPD Queue (Receptionist & Hospital Admin)
queueRouter.get('/hospital/:hospitalId', requireAuth, (req: AuthenticatedRequest, res) => {
  const { hospitalId } = req.params;
  const caller = req.user!;

  if (caller.role === 'hospital_admin' || caller.role === 'receptionist') {
    if (caller.hospital_id !== hospitalId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot access another facility’s queue.' } });
    }
  }

  const queue = queueRepo.findByHospital(hospitalId);
  res.json({ queue });
});

// 2. Active Session for Current Authenticated Patient
queueRouter.get('/active', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'patient') {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only patients can fetch their active visit status.' } });
  }

  const active = queueRepo.findActiveByPatient(req.user!.user_id);
  res.json({ session: active || null });
});

// 2b. Lookup Session by OP Number (for Doctor clinical view)
queueRouter.get('/op/:opNumber', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = queueRepo.findByOpNumber(req.params.opNumber);
  if (!session) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Queue session not found for this OP number.' } });
  }
  res.json({ session });
});

// 3. Receptionist Check-In & Transactional OP Number Generation
const checkInSchema = z.object({
  patientId: z.string(),
  hospitalId: z.string(),
  doctorId: z.string().optional(),
});

queueRouter.post('/check-in', requireAuth, requireRole(['receptionist', 'hospital_admin', 'main_admin', 'admin']), validateBody(checkInSchema), (req: AuthenticatedRequest, res) => {
  const { patientId, hospitalId, doctorId } = req.body;
  const caller = req.user!;

  if (caller.role === 'receptionist' && caller.hospital_id !== hospitalId) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot check in patients for other facilities.' } });
  }

  const patient = patientRepo.findById(patientId);
  if (!patient) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient record not found.' } });
  }

  const hospital = hospitalRepo.findById(hospitalId);
  if (!hospital) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Hospital facility not found.' } });
  }

  // Idempotency: prevent double check-in if patient already has active queue entry
  const existingActive = queueRepo.findActiveByPatient(patientId);
  if (existingActive && existingActive.hospital_id === hospitalId) {
    return res.json({
      message: 'Patient already has an active visit queue entry.',
      session: existingActive,
    });
  }

  const id = `queue-${Date.now()}`;
  const opNumber = queueRepo.generateNextOpNumber(hospital.code);

  queueRepo.create({
    id,
    op_number: opNumber,
    patient_id: patientId,
    doctor_id: doctorId || null,
    hospital_id: hospitalId,
    status: 'checked_in',
  });

  const createdSession = queueRepo.findById(id);

  auditRepo.log({
    actor_id: caller.user_id,
    actor_name: caller.name,
    actor_role: caller.role,
    action: 'CHECK_IN_PATIENT',
    target_resource: 'queue_entries',
    target_id: id,
    details: `Checked in patient ${patient.name} with OP Number ${opNumber} at ${hospital.name}.`,
    ip_address: req.ip,
  });

  res.status(201).json({
    message: 'Patient checked in successfully.',
    session: createdSession,
  });
});

// 4. Update Status (e.g. Doctor Marks as Consulted)
const updateStatusSchema = z.object({
  status: z.enum(['checked_in', 'consulted', 'admitted', 'completed', 'cancelled']),
});

queueRouter.patch('/:id/status', requireAuth, validateBody(updateStatusSchema), (req: AuthenticatedRequest, res) => {
  const entry = queueRepo.findById(req.params.id);
  if (!entry) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Queue entry not found.' } });
  }

  queueRepo.updateStatus(entry.id, req.body.status);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'UPDATE_QUEUE_STATUS',
    target_resource: 'queue_entries',
    target_id: entry.id,
    details: `Updated visit ${entry.op_number} status to ${req.body.status}.`,
    ip_address: req.ip,
  });

  res.json({ message: `Queue entry status updated to ${req.body.status}.` });
});
