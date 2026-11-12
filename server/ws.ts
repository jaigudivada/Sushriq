import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { sessionRepo } from './repo/sessionRepo.js';
import { doctorRepo } from './repo/doctorRepo.js';
import { messageRepo } from './repo/messageRepo.js';

interface ClientConnection {
  ws: WebSocket;
  userId?: string;
  role?: string;
  name?: string;
  consultationId?: string;
  isAlive: boolean;
}

export function initWebSocketServer(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Map<WebSocket, ClientConnection>();

  // Heartbeat interval (every 30 seconds)
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      const client = clients.get(ws);
      if (!client) return;
      if (!client.isAlive) {
        if (client.userId && client.role === 'doctor') {
          doctorRepo.setPresence(client.userId, false);
          broadcastPresence(wss, client.userId, false);
        }
        clients.delete(ws);
        return ws.terminate();
      }
      client.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws: WebSocket, req) => {
    const client: ClientConnection = {
      ws,
      isAlive: true,
    };
    clients.set(ws, client);

    // Auto-authenticate from cookie in HTTP upgrade request
    if (req.headers.cookie) {
      const match = req.headers.cookie.match(/sushriq_session=([^;]+)/);
      if (match && match[1]) {
        const session = sessionRepo.findById(decodeURIComponent(match[1]));
        if (session) {
          client.userId = session.user_id;
          client.role = session.role;
          client.name = session.name;

          if (session.role === 'doctor') {
            doctorRepo.setPresence(session.user_id, true);
            broadcastPresence(wss, session.user_id, true);
            console.log(`[WS] Doctor ${session.name} online (via cookie).`);
          }
        }
      }
    }

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data: string) => {
      try {
        const msg = JSON.parse(data.toString());

        switch (msg.type) {
          // 1. Identify client using session cookie or user payload
          case 'AUTH': {
            if (msg.sessionId) {
              const session = sessionRepo.findById(msg.sessionId);
              if (session) {
                client.userId = session.user_id;
                client.role = session.role;
                client.name = session.name;
              }
            } else if (msg.userId) {
              client.userId = msg.userId;
              client.role = msg.role;
              client.name = msg.name;
            }

            if (client.userId && client.role === 'doctor') {
              doctorRepo.setPresence(client.userId, true);
              broadcastPresence(wss, client.userId, true);
              console.log(`[WS] Doctor ${client.name} online (via AUTH message).`);
            }
            ws.send(JSON.stringify({ type: 'AUTH_SUCCESS', userId: client.userId, role: client.role }));
            break;
          }

          // 2. Doctor availability toggle
          case 'SET_AVAILABILITY': {
            if (client.userId && client.role === 'doctor') {
              doctorRepo.setAvailability(client.userId, msg.isAvailable);
              broadcastPresence(wss, client.userId, true, msg.isAvailable);
            }
            break;
          }

          // 3. Join consultation room
          case 'JOIN_CONSULTATION': {
            client.consultationId = msg.consultationId;
            console.log(`[WS] User ${client.name || client.userId} joined consultation room ${msg.consultationId}`);
            // Notify peer in room that someone joined
            broadcastToRoom(clients, msg.consultationId, ws, {
              type: 'PEER_JOINED',
              userId: client.userId,
              role: client.role,
              name: client.name,
            });
            break;
          }

          // 4. WebRTC Signaling (Offer, Answer, ICE Candidate)
          case 'SIGNAL': {
            if (client.consultationId) {
              broadcastToRoom(clients, client.consultationId, ws, {
                type: 'SIGNAL',
                senderId: client.userId,
                senderRole: client.role,
                signal: msg.signal,
              });
            }
            break;
          }

          // 5. In-Call Chat Message
          case 'CHAT_MESSAGE': {
            if (client.consultationId && client.userId) {
              const msgId = `msg-${Date.now()}`;
              messageRepo.create({
                id: msgId,
                consultation_id: client.consultationId,
                sender_id: client.userId,
                sender_role: client.role || 'user',
                sender_name: client.name || 'Participant',
                content: msg.content.trim(),
              });

              // Broadcast to everyone in room including sender
              const payload = {
                type: 'CHAT_MESSAGE',
                id: msgId,
                consultationId: client.consultationId,
                senderId: client.userId,
                senderRole: client.role,
                senderName: client.name,
                content: msg.content.trim(),
                createdAt: new Date().toISOString(),
              };

              broadcastToRoom(clients, client.consultationId, null, payload);
            }
            break;
          }

          // 6. Ringing / Notify Doctor of incoming consultation
          case 'RING_DOCTOR': {
            const { doctorId, consultation } = msg;
            notifyUser(clients, doctorId, {
              type: 'INCOMING_CONSULTATION',
              consultation,
            });
            break;
          }

          // 7. Notify patient that doctor accepted/declined
          case 'CONSULTATION_STATUS_CHANGE': {
            const { patientId, consultationId, status } = msg;
            notifyUser(clients, patientId, {
              type: 'CONSULTATION_STATUS_UPDATE',
              consultationId,
              status,
            });
            break;
          }

          default:
            break;
        }
      } catch (err) {
        console.error('[WS] Message handling error:', err);
      }
    });

    ws.on('close', () => {
      if (client.userId && client.role === 'doctor') {
        doctorRepo.setPresence(client.userId, false);
        broadcastPresence(wss, client.userId, false);
        console.log(`[WS] Doctor ${client.name} went offline.`);
      }

      if (client.consultationId) {
        broadcastToRoom(clients, client.consultationId, ws, {
          type: 'PEER_LEFT',
          userId: client.userId,
          role: client.role,
        });
      }

      clients.delete(ws);
    });
  });

  return wss;
}

function broadcastPresence(wss: WebSocketServer, doctorId: string, isOnline: boolean, isAvailable?: boolean) {
  const payload = JSON.stringify({
    type: 'PRESENCE_UPDATE',
    doctorId,
    isOnline,
    isAvailable,
  });

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

function broadcastToRoom(
  clients: Map<WebSocket, ClientConnection>,
  consultationId: string,
  excludeWs: WebSocket | null,
  payload: any
) {
  const json = JSON.stringify(payload);
  clients.forEach((client, ws) => {
    if (client.consultationId === consultationId && ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
      ws.send(json);
    }
  });
}

function notifyUser(
  clients: Map<WebSocket, ClientConnection>,
  userId: string,
  payload: any
) {
  const json = JSON.stringify(payload);
  clients.forEach((client, ws) => {
    if (client.userId === userId && ws.readyState === WebSocket.OPEN) {
      ws.send(json);
    }
  });
}
