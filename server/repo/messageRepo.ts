import { db } from '../db.js';

export interface MessageRow {
  id: string;
  consultation_id: string;
  sender_id: string;
  sender_role: string;
  sender_name: string;
  content: string;
  created_at: string;
}

export const messageRepo = {
  create(message: Omit<MessageRow, 'created_at'>): void {
    db.prepare(`
      INSERT INTO consultation_messages (id, consultation_id, sender_id, sender_role, sender_name, content)
      VALUES (@id, @consultation_id, @sender_id, @sender_role, @sender_name, @content)
    `).run(message);
  },

  findByConsultation(consultationId: string): MessageRow[] {
    return db.prepare(`
      SELECT * FROM consultation_messages
      WHERE consultation_id = ?
      ORDER BY created_at ASC
    `).all(consultationId) as MessageRow[];
  },
};
