import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { hashPassword } from '../crypto.js';
import { auditRepo } from '../repo/auditRepo.js';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.js';

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole(['main_admin', 'admin']));

adminUsersRouter.get('/', (req: AuthenticatedRequest, res) => {
  const role = req.query.role as string | undefined;
  const search = (req.query.search as string | undefined)?.trim().toLowerCase();

  let users = db
    .prepare('SELECT id, role, name, email, phone, hospital_id, status, must_change_password, created_at FROM users ORDER BY created_at DESC')
    .all() as any[];

  if (role && role !== 'all') {
    users = users.filter((u) => u.role === role);
  }
  if (search) {
    users = users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(search) ||
        (u.email || '').toLowerCase().includes(search) ||
        (u.phone || '').toLowerCase().includes(search) ||
        (u.role || '').toLowerCase().includes(search)
    );
  }

  res.json({ users });
});

adminUsersRouter.post('/', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    role: z.enum(['patient', 'doctor', 'receptionist', 'hospital_admin', 'main_admin']),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    password: z.string().min(6).optional(),
    hospitalId: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid user input.' } });
  }

  const id = `user-${Date.now()}`;
  const passwordHash = parsed.data.password ? await hashPassword(parsed.data.password) : null;

  db.prepare(`
    INSERT INTO users (id, role, name, email, phone, password_hash, must_change_password, hospital_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(
    id,
    parsed.data.role,
    parsed.data.name,
    parsed.data.email || null,
    parsed.data.phone || null,
    passwordHash,
    parsed.data.role === 'patient' ? 0 : 1,
    parsed.data.hospitalId || null
  );

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'USER_CREATED',
    target_resource: 'users',
    target_id: id,
    details: `${parsed.data.name} (${parsed.data.role})`,
  });

  const created = db
    .prepare('SELECT id, role, name, email, phone, hospital_id, status, created_at FROM users WHERE id = ?')
    .get(id);
  res.status(201).json({ user: created });
});

adminUsersRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
  }

  const { name, email, phone, hospitalId } = req.body || {};
  db.prepare(`
    UPDATE users SET name = ?, email = ?, phone = ?, hospital_id = ? WHERE id = ?
  `).run(
    name ?? existing.name,
    email ?? existing.email,
    phone ?? existing.phone,
    hospitalId !== undefined ? hospitalId : existing.hospital_id,
    id
  );

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'USER_UPDATED',
    target_resource: 'users',
    target_id: id,
  });

  res.json({ message: 'User updated' });
});

adminUsersRouter.post('/:id/toggle-status', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  if (req.user!.user_id === id) {
    return res.status(403).json({
      error: { code: 'SELF_ACTION_FORBIDDEN', message: 'Main Admin cannot deactivate their own account.' },
    });
  }

  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
  }

  const nextStatus = existing.status === 'active' ? 'inactive' : 'active';
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(nextStatus, id);

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'USER_STATUS_TOGGLED',
    target_resource: 'users',
    target_id: id,
    details: nextStatus,
  });

  res.json({ status: nextStatus });
});

adminUsersRouter.post('/:id/reset-credentials', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
  }

  const tempPass = String(req.body?.password || 'Sushriq#Temp2026!');
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(
    hashPassword(tempPass),
    id
  );

  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'CREDENTIALS_RESET',
    target_resource: 'users',
    target_id: id,
  });

  res.json({ message: 'Credentials reset', mustChangePassword: true });
});

adminUsersRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  if (req.user!.user_id === id) {
    return res.status(403).json({
      error: { code: 'SELF_ACTION_FORBIDDEN', message: 'Main Admin cannot delete their own account.' },
    });
  }

  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  auditRepo.log({
    actor_id: req.user!.user_id,
    actor_name: req.user!.name,
    actor_role: req.user!.role,
    action: 'USER_DELETED',
    target_resource: 'users',
    target_id: id,
    details: existing.name,
  });

  res.json({ message: 'User deleted' });
});
