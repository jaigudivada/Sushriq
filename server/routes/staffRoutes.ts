import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { userRepo } from '../repo/userRepo.js';
import { doctorRepo } from '../repo/doctorRepo.js';
import { hospitalRepo } from '../repo/hospitalRepo.js';
import { auditRepo } from '../repo/auditRepo.js';
import { hashPassword } from '../crypto.js';

export const staffRouter = Router();

// List staff
staffRouter.get('/', requireAuth, requireRole(['main_admin', 'admin', 'hospital_admin', 'receptionist']), (req: AuthenticatedRequest, res) => {
  const { role, hospital_id } = req.user!;
  const targetHospitalId = (req.query.hospitalId as string) || hospital_id;
  const roleFilter = req.query.role as string;

  if (roleFilter === 'hospital_admin') {
    if (role !== 'main_admin' && role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only main admin can list hospital administrators.' } });
    }
    const admins = userRepo.findHospitalAdmins(targetHospitalId || undefined);
    return res.json({ staff: admins });
  }

  if (!targetHospitalId) {
    return res.status(400).json({ error: { code: 'MISSING_HOSPITAL_ID', message: 'Hospital ID required.' } });
  }

  // Hospital admin can only list their own hospital staff
  if (role === 'hospital_admin' && targetHospitalId !== hospital_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to other hospital facilities.' } });
  }

  const staffList = userRepo.findStaffByHospital(targetHospitalId).map((s) => {
    let doctorDetails = null;
    if (s.role === 'doctor') {
      doctorDetails = doctorRepo.findById(s.id);
    }
    return {
      ...s,
      specialty: doctorDetails?.specialty || null,
      qualifications: doctorDetails?.qualifications || null,
      teleEnabled: Boolean(doctorDetails?.tele_enabled),
      isOnline: Boolean(doctorDetails?.is_online),
      isAvailable: Boolean(doctorDetails?.is_available),
    };
  });

  res.json({ staff: staffList });
});

// Create staff member
const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['doctor', 'receptionist', 'hospital_admin']),
  hospitalId: z.string(),
  specialty: z.string().optional(),
  qualifications: z.string().optional(),
  city: z.string().optional(),
  consultFee: z.coerce.number().optional(),
  teleEnabled: z.boolean().optional(),
});

staffRouter.post('/', requireAuth, validateBody(createStaffSchema), async (req: AuthenticatedRequest, res) => {
  const caller = req.user!;
  const { name, email, password, role, hospitalId, specialty, qualifications, city, consultFee, teleEnabled } = req.body;

  // Authorization checks
  if (role === 'hospital_admin') {
    if (caller.role !== 'main_admin' && caller.role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only main admin can create hospital administrators.' } });
    }
  } else {
    // Doctor or Receptionist
    if (caller.role === 'hospital_admin' && caller.hospital_id !== hospitalId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot create staff for another hospital facility.' } });
    }
    if (caller.role !== 'hospital_admin' && caller.role !== 'main_admin' && caller.role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Permission denied.' } });
    }
  }

  const existing = userRepo.findByEmail(email);
  if (existing) {
    return res.status(400).json({ error: { code: 'DUPLICATE_EMAIL', message: 'An account with this email address already exists.' } });
  }

  const hospital = hospitalRepo.findById(hospitalId);
  if (!hospital) {
    return res.status(404).json({ error: { code: 'HOSPITAL_NOT_FOUND', message: 'Hospital facility does not exist.' } });
  }

  const userId = `staff-${Date.now()}`;
  const passwordHash = await hashPassword(password);

  userRepo.create({
    id: userId,
    role,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: null,
    password_hash: passwordHash,
    must_change_password: 1, // Temporary password requires change upon first login
    hospital_id: hospitalId,
    status: 'active',
  });

  if (role === 'doctor') {
    doctorRepo.create({
      user_id: userId,
      specialty: specialty?.trim() || 'General Medicine',
      qualifications: qualifications?.trim() || 'MBBS',
      hospital_affiliation: hospital.name,
      city: city?.trim() || hospital.city,
      years_exp: 5,
      consult_fee: consultFee || 800,
      tele_enabled: teleEnabled !== false ? 1 : 0,
      is_available: 1,
      is_online: 0,
      bio: 'Consulting Physician',
    });
  }

  auditRepo.log({
    actor_id: caller.user_id,
    actor_name: caller.name,
    actor_role: caller.role,
    action: 'CREATE_STAFF',
    target_resource: 'user',
    target_id: userId,
    details: `Created new ${role} ${name} (${email}) for hospital ${hospital.name}.`,
    ip_address: req.ip,
  });

  res.status(201).json({
    message: `${role} account created successfully. Temporary password issued.`,
    userId,
  });
});

// Toggle staff active/inactive status
staffRouter.patch('/:id/status', requireAuth, requireRole(['main_admin', 'hospital_admin', 'admin']), async (req: AuthenticatedRequest, res) => {
  const target = userRepo.findById(req.params.id);
  if (!target) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Staff member not found.' } });
  }

  if (req.user!.role === 'hospital_admin' && target.hospital_id !== req.user!.hospital_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot manage staff outside your facility.' } });
  }

  const newStatus = target.status === 'active' ? 'inactive' : 'active';
  userRepo.setStatus(target.id, newStatus);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'UPDATE_STAFF_STATUS',
    target_resource: 'user',
    target_id: target.id,
    details: `Toggled status of ${target.name} to ${newStatus}.`,
    ip_address: req.ip,
  });

  res.json({ message: `Staff status updated to ${newStatus}.` });
});

// Delete staff member
staffRouter.delete('/:id', requireAuth, requireRole(['main_admin', 'hospital_admin', 'admin']), async (req: AuthenticatedRequest, res) => {
  const target = userRepo.findById(req.params.id);
  if (!target) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Staff member not found.' } });
  }

  if (req.user!.role === 'hospital_admin' && target.hospital_id !== req.user!.hospital_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot delete staff outside your facility.' } });
  }

  userRepo.delete(target.id);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'DELETE_STAFF',
    target_resource: 'user',
    target_id: target.id,
    details: `Deleted ${target.role} account ${target.name}.`,
    ip_address: req.ip,
  });

  res.json({ message: 'Staff member removed.' });
});
