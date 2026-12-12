import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { doctorRepo } from '../repo/doctorRepo.js';
import { queueRepo } from '../repo/queueRepo.js';
import { consultationRepo } from '../repo/consultationRepo.js';
import { hospitalRepo } from '../repo/hospitalRepo.js';

export const doctorRouter = Router();

// 1. Public / Patient Tele-Specialists Directory (Real DB data, real presence)
doctorRouter.get('/directory', (req, res) => {
  const city = req.query.city as string | undefined;
  const specialty = req.query.specialty as string | undefined;

  const doctors = doctorRepo.findTeleDoctors(city, specialty).map((doc) => ({
    id: doc.user_id,
    name: doc.name,
    specialty: doc.specialty,
    qualifications: doc.qualifications,
    hospitalAffiliation: doc.hospital_affiliation,
    city: doc.city,
    yearsExp: doc.years_exp,
    consultFee: doc.consult_fee,
    teleEnabled: Boolean(doc.tele_enabled),
    isAvailable: Boolean(doc.is_available),
    isOnline: Boolean(doc.is_online),
    canConnect: Boolean(doc.tele_enabled && doc.is_available && doc.is_online),
    bio: doc.bio,
    isDemo: true,
  }));

  res.json({ doctors });
});

// 2. Doctor Self-Profile
doctorRouter.get('/me', requireAuth, requireRole(['doctor']), (req: AuthenticatedRequest, res) => {
  const profile = doctorRepo.findFullProfile(req.user!.user_id);
  if (!profile) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doctor clinical profile not found.' } });
  }

  let hospitalName = profile.hospital_affiliation;
  if (req.user!.hospital_id) {
    const hosp = hospitalRepo.findById(req.user!.hospital_id);
    if (hosp) hospitalName = hosp.name;
  }

  res.json({
    doctor: {
      id: profile.user_id,
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      specialty: profile.specialty,
      qualifications: profile.qualifications,
      hospitalName,
      city: profile.city,
      consultFee: profile.consult_fee,
      teleEnabled: Boolean(profile.tele_enabled),
      isAvailable: Boolean(profile.is_available),
      isOnline: Boolean(profile.is_online),
      bio: profile.bio,
    },
  });
});

// 3. Toggle Doctor Availability
const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

doctorRouter.patch('/me/availability', requireAuth, requireRole(['doctor']), validateBody(availabilitySchema), (req: AuthenticatedRequest, res) => {
  doctorRepo.setAvailability(req.user!.user_id, req.body.isAvailable);
  res.json({ message: `Consultation availability set to ${req.body.isAvailable ? 'available' : 'unavailable'}.` });
});

// 3b. Update Doctor Live Consulting Fee
const feeSchema = z.object({
  consultFee: z.coerce.number().min(0, 'Fee cannot be negative').max(50000, 'Fee cannot exceed ₹50,000'),
});

doctorRouter.patch('/me/fee', requireAuth, requireRole(['doctor']), validateBody(feeSchema), (req: AuthenticatedRequest, res) => {
  const consultFee = Math.round(req.body.consultFee);
  doctorRepo.updateProfile(req.user!.user_id, { consult_fee: consultFee });
  res.json({ consultFee, message: `Live consulting fee updated to ₹${consultFee}.` });
});

// 4. Doctor OPD Assigned Queue
doctorRouter.get('/me/queue', requireAuth, requireRole(['doctor']), (req: AuthenticatedRequest, res) => {
  const hospitalId = req.user!.hospital_id;
  if (!hospitalId) {
    return res.status(400).json({ error: { code: 'NO_HOSPITAL', message: 'Doctor account is not attached to a hospital facility.' } });
  }

  const queue = queueRepo.findDoctorQueue(hospitalId, req.user!.user_id);
  res.json({ queue });
});

// 5. Incoming Tele-Consultation Request (For Ringing Notification)
doctorRouter.get('/me/incoming', requireAuth, requireRole(['doctor']), (req: AuthenticatedRequest, res) => {
  const active = consultationRepo.findActiveForDoctor(req.user!.user_id);
  res.json({ incoming: active || null });
});
