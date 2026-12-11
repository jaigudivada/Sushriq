import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

export const emergencyServicesRouter = Router();

const ALLOWED_SERVICE_ROLES = ['patient', 'doctor', 'receptionist', 'hospital_admin', 'ambulance_provider'];

// -------------------------------------------------------------
// BLOOD BANK ROUTES (Allowed: all roles except main_admin)
// -------------------------------------------------------------
emergencyServicesRouter.get(
  '/blood-bank/donors',
  requireAuth,
  requireRole(ALLOWED_SERVICE_ROLES),
  (_req, res) => {
    const donors = db.prepare('SELECT * FROM blood_donors ORDER BY updated_at DESC').all();
    res.json({ donors });
  }
);

emergencyServicesRouter.post(
  '/blood-bank/requests',
  requireAuth,
  requireRole(ALLOWED_SERVICE_ROLES),
  (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      targetType: z.enum(['blood_bank', 'user_donor']),
      targetId: z.string().min(1),
      targetName: z.string().min(1),
      city: z.string().min(1),
      bloodGroup: z.string().min(2),
      unitsNeeded: z.number().int().min(1).max(10),
      urgency: z.enum(['critical', 'urgent', 'standard']).default('urgent'),
      hospitalName: z.string().min(1),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid blood request input.' } });
    }

    const id = `breq-${Date.now()}`;
    db.prepare(`
      INSERT INTO blood_requests (
        id, requester_id, requester_name, requester_phone,
        target_type, target_id, target_name, city, blood_group,
        units_needed, urgency, hospital_name, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(
      id,
      req.user!.user_id,
      req.user!.name,
      req.user!.phone || '',
      parsed.data.targetType,
      parsed.data.targetId,
      parsed.data.targetName,
      parsed.data.city,
      parsed.data.bloodGroup,
      parsed.data.unitsNeeded,
      parsed.data.urgency,
      parsed.data.hospitalName
    );

    const created = db.prepare('SELECT * FROM blood_requests WHERE id = ?').get(id);
    res.status(201).json({ request: created });
  }
);

// -------------------------------------------------------------
// AMBULANCE ROUTES (Allowed: all roles except main_admin)
// -------------------------------------------------------------
emergencyServicesRouter.get(
  '/ambulance/units',
  requireAuth,
  requireRole(ALLOWED_SERVICE_ROLES),
  (_req, res) => {
    const units = db.prepare('SELECT * FROM ambulance_units ORDER BY created_at DESC').all();
    res.json({ units });
  }
);

emergencyServicesRouter.post(
  '/ambulance/units',
  requireAuth,
  requireRole(['ambulance_provider']),
  (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      name: z.string().min(2),
      baseCity: z.string().min(2),
      vehicleType: z.string().min(2),
      supportsInterCity: z.boolean().default(true),
      baseFare: z.number().min(0),
      perKmRate: z.number().min(1),
      phone: z.string().min(6),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid ambulance unit details.' } });
    }

    const id = `amb-unit-${Date.now()}`;
    db.prepare(`
      INSERT INTO ambulance_units (
        id, provider_user_id, operator_type, name, operator_name,
        base_city, vehicle_type, supports_inter_city, base_fare, per_km_rate, phone, available
      ) VALUES (?, ?, 'private', ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      req.user!.user_id,
      parsed.data.name,
      req.user!.name,
      parsed.data.baseCity,
      parsed.data.vehicleType,
      parsed.data.supportsInterCity ? 1 : 0,
      parsed.data.baseFare,
      parsed.data.perKmRate,
      parsed.data.phone
    );

    const created = db.prepare('SELECT * FROM ambulance_units WHERE id = ?').get(id);
    res.status(201).json({ unit: created });
  }
);

emergencyServicesRouter.post(
  '/ambulance/requests',
  requireAuth,
  requireRole(ALLOWED_SERVICE_ROLES),
  (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      ambulanceId: z.string().min(1),
      ambulanceName: z.string().min(1),
      pickupCity: z.string().min(1),
      pickupAddress: z.string().min(2),
      destinationCity: z.string().min(1),
      destinationHospital: z.string().min(2),
      isInterCity: z.boolean(),
      estimatedKm: z.number().int().min(1),
      estimatedFare: z.number().min(0),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid ambulance dispatch input.' } });
    }

    const id = `amb-req-${Date.now()}`;
    db.prepare(`
      INSERT INTO ambulance_requests (
        id, requester_id, requester_name, requester_phone,
        ambulance_id, ambulance_name, pickup_city, pickup_address,
        destination_city, destination_hospital, is_inter_city,
        estimated_km, estimated_fare, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dispatched')
    `).run(
      id,
      req.user!.user_id,
      req.user!.name,
      req.user!.phone || '',
      parsed.data.ambulanceId,
      parsed.data.ambulanceName,
      parsed.data.pickupCity,
      parsed.data.pickupAddress,
      parsed.data.destinationCity,
      parsed.data.destinationHospital,
      parsed.data.isInterCity ? 1 : 0,
      parsed.data.estimatedKm,
      parsed.data.estimatedFare
    );

    const created = db.prepare('SELECT * FROM ambulance_requests WHERE id = ?').get(id);
    res.status(201).json({ booking: created });
  }
);
