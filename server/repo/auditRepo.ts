import { db } from '../db.js';

export interface AuditEntry {
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  target_resource: string;
  target_id?: string | null;
  details?: string | null;
  ip_address?: string | null;
}

export const auditRepo = {
  log(entry: AuditEntry): void {
    db.prepare(`
      INSERT INTO audit_log (actor_id, actor_name, actor_role, action, target_resource, target_id, details, ip_address)
      VALUES (@actor_id, @actor_name, @actor_role, @action, @target_resource, @target_id, @details, @ip_address)
    `).run({
      actor_id: entry.actor_id || null,
      actor_name: entry.actor_name,
      actor_role: entry.actor_role,
      action: entry.action,
      target_resource: entry.target_resource,
      target_id: entry.target_id || null,
      details: entry.details || null,
      ip_address: entry.ip_address || null,
    });
  },

  findRecent(limit = 100): any[] {
    return db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?').all(limit);
  },
};
