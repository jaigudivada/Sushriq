import { Router, Response } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { userRepo } from '../repo/userRepo.js';
import { patientRepo } from '../repo/patientRepo.js';
import { sessionRepo } from '../repo/sessionRepo.js';
import { auditRepo } from '../repo/auditRepo.js';
import { db } from '../db.js';
import { hashPassword, verifyPassword, generateSessionId, generateOtpCode } from '../crypto.js';
import {
  DUPLICATE_PATIENT_ERROR,
  formatAbhaInput,
  normalizePhone10,
  isAbhaLike,
  normalizeAbha,
} from '../../src/lib/patientIdentity.js';

export const authRouter = Router();

const setSessionCookie = (res: Response, sessionId: string) => {
  res.cookie('sushriq_session', sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // localhost
    path: '/',
    maxAge: 72 * 60 * 60 * 1000,
  });
};

// 1. Staff Login (Email + Password)
const staffLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/staff/login', validateBody(staffLoginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = userRepo.findByEmail(email);

  if (!user || !user.password_hash) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email address or password.' },
    });
  }

  if (user.status !== 'active') {
    return res.status(403).json({
      error: { code: 'ACCOUNT_DEACTIVATED', message: 'This account has been deactivated by an administrator.' },
    });
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email address or password.' },
    });
  }

  const sessionId = generateSessionId();
  sessionRepo.create(sessionId, user.id, user.role);
  setSessionCookie(res, sessionId);

  auditRepo.log({
    actor_id: user.id,
    actor_name: user.name,
    actor_role: user.role,
    action: 'LOGIN_STAFF',
    target_resource: 'auth',
    details: `Staff member ${user.name} logged in.`,
    ip_address: req.ip,
  });

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      hospitalId: user.hospital_id,
      mustChangePassword: Boolean(user.must_change_password),
    },
  });
});

// 2. Patient OTP Request
const otpRequestSchema = z.object({
  phone: z.string().min(10),
});

authRouter.post('/otp/request', validateBody(otpRequestSchema), (req, res) => {
  const cleanPhone = req.body.phone.replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) {
    return res.status(400).json({
      error: { code: 'INVALID_PHONE', message: 'Please provide a valid 10-digit mobile number.' },
    });
  }

  const otp = generateOtpCode();
  sessionRepo.saveOtp(cleanPhone, otp);

  // Terminal logging only outside production (never log OTPs in production)
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\x1b[36m[SUSHRIQ DEV OTP]\x1b[0m Mobile: +91 ${cleanPhone} => Code: \x1b[32m\x1b[1m${otp}\x1b[0m (Valid for 5 mins)`);
  }

  res.json({
    message: `OTP generated for +91 ${cleanPhone}.`,
    devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
  });
});

// 3. Patient OTP Verification / Sign In
const otpVerifySchema = z.object({
  phone: z.string().min(10),
  code: z.string().length(6),
});

authRouter.post('/otp/verify', validateBody(otpVerifySchema), (req, res) => {
  const cleanPhone = req.body.phone.replace(/\D/g, '').slice(-10);
  const { code } = req.body;

  const result = sessionRepo.verifyOtp(cleanPhone, code);
  if (!result.valid) {
    return res.status(400).json({
      error: { code: 'INVALID_OTP', message: result.reason || 'Verification failed.' },
    });
  }

  // Lookup patient
  let user = userRepo.findByPhone(cleanPhone);

  if (!user) {
    // Patient not registered yet: notify client to prompt for registration
    return res.json({
      requiresRegistration: true,
      phone: cleanPhone,
    });
  }

  if (user.status !== 'active') {
    return res.status(403).json({
      error: { code: 'ACCOUNT_DEACTIVATED', message: 'This patient record is inactive.' },
    });
  }

  const sessionId = generateSessionId();
  sessionRepo.create(sessionId, user.id, 'patient');
  setSessionCookie(res, sessionId);

  const patient = patientRepo.findById(user.id);

  auditRepo.log({
    actor_id: user.id,
    actor_name: user.name,
    actor_role: 'patient',
    action: 'LOGIN_PATIENT',
    target_resource: 'auth',
    details: `Patient ${user.name} logged in via phone OTP.`,
    ip_address: req.ip,
  });

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: 'patient',
      hospitalId: null,
      mustChangePassword: false,
    },
    patient,
  });
});

// 4. Patient Registration (when new phone / ABHA)
const patientRegisterSchema = z.object({
  phone: z.string().min(10),
  universalHealthId: z.string().optional(),
  name: z.string().min(2),
  age: z.coerce.number().min(0).max(120),
  gender: z.string().min(1),
  bloodGroup: z.string().min(1),
  allergies: z.string().optional(),
  chronicConditions: z.string().optional(),
  emergencyContactName: z.string().min(2),
  emergencyContactPhone: z.string().min(10),
  emergencyContactRelation: z.string().min(2),
});

authRouter.post('/patient/register', validateBody(patientRegisterSchema), (req, res) => {
  if (isAbhaLike(req.body.phone)) {
    return res.status(400).json({
      error: { code: 'INVALID_PHONE', message: 'Please enter a valid 10-digit mobile number (not an ABHA ID).' },
    });
  }
  const cleanPhone = normalizePhone10(req.body.phone);
  if (cleanPhone.length !== 10) {
    return res.status(400).json({
      error: { code: 'INVALID_PHONE', message: 'Please provide a valid 10-digit mobile number.' },
    });
  }

  const providedAbha = req.body.universalHealthId ? formatAbhaInput(req.body.universalHealthId) : '';
  const userId = `pat-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const allergiesArray = req.body.allergies
    ? req.body.allergies.split(',').map((s: string) => s.trim()).filter(Boolean)
    : [];

  const chronicArray = req.body.chronicConditions
    ? req.body.chronicConditions.split(',').map((s: string) => s.trim()).filter(Boolean)
    : [];

  const createTx = db.transaction(() => {
    if (userRepo.findByPhone(cleanPhone)) {
      const err: any = new Error(DUPLICATE_PATIENT_ERROR);
      err.code = 'DUPLICATE_PATIENT';
      throw err;
    }

    let healthId = providedAbha;
    if (healthId) {
      if (patientRepo.findByUniversalHealthId(healthId)) {
        const err: any = new Error(DUPLICATE_PATIENT_ERROR);
        err.code = 'DUPLICATE_PATIENT';
        throw err;
      }
    } else {
      for (let i = 0; i < 20; i++) {
        const candidate = `ABHA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
        if (!patientRepo.findByUniversalHealthId(candidate)) {
          healthId = candidate;
          break;
        }
      }
      if (!healthId) {
        healthId = `ABHA-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
    }

    userRepo.create({
      id: userId,
      role: 'patient',
      name: req.body.name.trim(),
      email: null,
      phone: `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}`,
      password_hash: null,
      must_change_password: 0,
      hospital_id: null,
      status: 'active',
    });

    patientRepo.create({
      user_id: userId,
      universal_health_id: healthId,
      age: req.body.age,
      gender: req.body.gender,
      blood_group: req.body.bloodGroup,
      allergies: JSON.stringify(allergiesArray),
      chronic_conditions: JSON.stringify(chronicArray),
      implanted_devices: JSON.stringify([]),
      emergency_contact_name: req.body.emergencyContactName.trim(),
      emergency_contact_phone: req.body.emergencyContactPhone.trim(),
      emergency_contact_relation: req.body.emergencyContactRelation.trim(),
    });

    return healthId;
  });

  try {
    createTx();
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'DUPLICATE_PATIENT' || code.startsWith('SQLITE_CONSTRAINT')) {
      return res.status(409).json({
        error: { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR },
      });
    }
    throw err;
  }

  const sessionId = generateSessionId();
  sessionRepo.create(sessionId, userId, 'patient');
  setSessionCookie(res, sessionId);

  const patient = patientRepo.findById(userId);

  auditRepo.log({
    actor_id: userId,
    actor_name: req.body.name.trim(),
    actor_role: 'patient',
    action: 'REGISTER_PATIENT',
    target_resource: 'patient',
    target_id: userId,
    details: 'New patient registered via self-service verification.',
    ip_address: req.ip,
  });

  res.status(201).json({
    user: {
      id: userId,
      name: req.body.name.trim(),
      phone: `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}`,
      role: 'patient',
      hospitalId: null,
      mustChangePassword: false,
    },
    patient,
  });
});

// 5. Change Password (for must_change_password or user self-update)
const changePasswordSchema = z.object({
  newPassword: z.string().min(6),
});

authRouter.post('/password/change', requireAuth, validateBody(changePasswordSchema), async (req: AuthenticatedRequest, res) => {
  const hash = await hashPassword(req.body.newPassword);
  userRepo.updatePassword(req.user!.user_id, hash);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'CHANGE_PASSWORD',
    target_resource: 'user',
    target_id: req.user!.user_id,
    details: 'User updated their account password.',
    ip_address: req.ip,
  });

  res.json({ message: 'Password updated successfully.' });
});

// 6. Admin Password Reset for Staff Member
const resetPasswordSchema = z.object({
  userId: z.string(),
  newPassword: z.string().min(6),
});

authRouter.post('/password/reset', requireAuth, requireRole(['main_admin', 'hospital_admin', 'admin']), validateBody(resetPasswordSchema), async (req: AuthenticatedRequest, res) => {
  const targetUser = userRepo.findById(req.body.userId);
  if (!targetUser) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Target user account not found.' } });
  }

  // Hospital admin can only reset staff in their hospital
  if (req.user!.role === 'hospital_admin' && targetUser.hospital_id !== req.user!.hospital_id) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot reset passwords for staff outside your hospital facility.' } });
  }

  const hash = await hashPassword(req.body.newPassword);
  userRepo.updatePassword(targetUser.id, hash);

  // Set must_change_password = 1 so they must change it upon login
  const { db } = await import('../db.js');
  db.prepare('UPDATE users SET must_change_password = 1 WHERE id = ?').run(targetUser.id);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'RESET_PASSWORD',
    target_resource: 'user',
    target_id: targetUser.id,
    details: `Admin reset password for user ${targetUser.name} (${targetUser.email}).`,
    ip_address: req.ip,
  });

  res.json({ message: `Password reset successfully for ${targetUser.name}. Temporary password set.` });
});

// 7. Session Introspection (Who Am I?)
authRouter.get('/me', (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.json({ user: null, status: 'anonymous' });
  }

  let patientProfile = null;
  if (req.user.role === 'patient') {
    patientProfile = patientRepo.findById(req.user.user_id);
  }

  res.json({
    status: 'authenticated',
    user: {
      id: req.user.user_id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
      hospitalId: req.user.hospital_id,
      mustChangePassword: Boolean(req.user.must_change_password),
    },
    patient: patientProfile,
  });
});

// 8. Logout
authRouter.post('/logout', (req: AuthenticatedRequest, res) => {
  const sessionId = req.cookies?.sushriq_session;
  if (sessionId) {
    sessionRepo.delete(sessionId);
  }
  res.clearCookie('sushriq_session', { path: '/' });
  res.json({ message: 'Signed out successfully.' });
});
