import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { hospitalRepo } from '../repo/hospitalRepo.js';
import { auditRepo } from '../repo/auditRepo.js';

export const hospitalRouter = Router();

// List all hospitals
hospitalRouter.get('/', (req, res) => {
  const hospitals = hospitalRepo.findAll().map((h) => ({
    ...h,
    departments: JSON.parse(h.departments || '[]'),
  }));
  res.json({ hospitals });
});

// Get single hospital
hospitalRouter.get('/:id', (req, res) => {
  const hospital = hospitalRepo.findById(req.params.id);
  if (!hospital) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Hospital not found.' } });
  }
  res.json({
    hospital: {
      ...hospital,
      departments: JSON.parse(hospital.departments || '[]'),
    },
  });
});

// Create hospital (Main admin only)
const createHospitalSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  city: z.string().min(2),
  address: z.string().min(5),
  contactNumber: z.string().min(8),
  email: z.string().email(),
  departments: z.array(z.string()).optional(),
});

hospitalRouter.post('/', requireAuth, requireRole(['main_admin', 'admin']), validateBody(createHospitalSchema), (req: AuthenticatedRequest, res) => {
  const existing = hospitalRepo.findByCode(req.body.code);
  if (existing) {
    return res.status(400).json({ error: { code: 'DUPLICATE_CODE', message: 'Hospital facility code already in use.' } });
  }

  const id = `hosp-${Date.now()}`;
  hospitalRepo.create({
    id,
    name: req.body.name.trim(),
    code: req.body.code.trim().toUpperCase(),
    city: req.body.city.trim(),
    address: req.body.address.trim(),
    contact_number: req.body.contactNumber.trim(),
    email: req.body.email.trim().toLowerCase(),
    status: 'active',
    departments: JSON.stringify(req.body.departments || ['General Medicine', 'Emergency Care']),
  });

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'CREATE_HOSPITAL',
    target_resource: 'hospital',
    target_id: id,
    details: `Created new hospital ${req.body.name} (${req.body.code}).`,
    ip_address: req.ip,
  });

  res.status(201).json({ message: 'Hospital created successfully.', hospitalId: id });
});

// Toggle status (Main admin only)
const statusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});

hospitalRouter.patch('/:id/status', requireAuth, requireRole(['main_admin', 'admin']), validateBody(statusSchema), (req: AuthenticatedRequest, res) => {
  const hospital = hospitalRepo.findById(req.params.id);
  if (!hospital) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Hospital facility not found.' } });
  }

  hospitalRepo.setStatus(req.params.id, req.body.status);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'UPDATE_HOSPITAL_STATUS',
    target_resource: 'hospital',
    target_id: req.params.id,
    details: `Updated hospital status to ${req.body.status}.`,
    ip_address: req.ip,
  });

  res.json({ message: `Hospital status updated to ${req.body.status}.` });
});

// Delete hospital (Main admin only)
hospitalRouter.delete('/:id', requireAuth, requireRole(['main_admin', 'admin']), (req: AuthenticatedRequest, res) => {
  hospitalRepo.delete(req.params.id);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'DELETE_HOSPITAL',
    target_resource: 'hospital',
    target_id: req.params.id,
    details: `Deleted hospital facility ${req.params.id}.`,
    ip_address: req.ip,
  });

  res.json({ message: 'Hospital facility removed.' });
});
