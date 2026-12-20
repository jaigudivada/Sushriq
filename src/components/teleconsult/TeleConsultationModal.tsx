import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Send,
  FileText,
  CheckCircle,
  Plus,
  Trash2,
  AlertCircle,
  Clock,
  User,
  Shield,
  Activity,
  Wifi,
  Gauge,
  PhoneCall,
  X,
  Eye,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { EmbeddedDocumentViewer } from '../patient/EmbeddedDocumentViewer';
import { PrescriptionRecordDetails, hasPrescriptionDetails } from '../patient/PrescriptionRecordDetails';
import { consultationApi, patientApi } from '../../lib/api';
import { cloudDb } from '../../lib/firestoreDb';
import { useAuth } from '../../context/AuthContext';
import {
  applySenderBitrateProfile,
  NetworkMetrics,
  NetworkProfile,
  readConnectionMetrics,
  tuneSdpForHighLatency,
} from '../../lib/webrtcQuality';

interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

interface TeleConsultationModalProps {
  consultationId: string;
  role: 'patient' | 'doctor';
  consultationData?: any;
  isFullPage?: boolean;
  initialQueuedAcknowledged?: boolean;
  onClose: () => void;
  onPrescriptionCreated?: (rx: any) => void;
}

export const TeleConsultationModal: React.FC<TeleConsultationModalProps> = ({
  consultationId,
  role,
  consultationData,
  isFullPage = false,
  initialQueuedAcknowledged = false,
  onClose,
  onPrescriptionCreated,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'video' | 'history' | 'rx'>('video');
  const [consultation, setConsultation] = useState<any>(consultationData || null);
  const [callEnded, setCallEnded] = useState(false);
  const [createdRx, setCreatedRx] = useState<any>(null);

  // Media & WebRTC state
  const [micMuted, setMicMuted] = useState(false);
  const [videoDisabled, setVideoDisabled] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteStreamActive, setRemoteStreamActive] = useState(false);
  const [remoteAudioActive, setRemoteAudioActive] = useState(false);
  const [remoteAudioBlocked, setRemoteAudioBlocked] = useState(false);
  const [iceState, setIceState] = useState<string>('initializing');
  const [networkMetrics, setNetworkMetrics] = useState<NetworkMetrics | null>(null);
  const [lowDataMode, setLowDataMode] = useState(false);
  const [endRequestedByPatient, setEndRequestedByPatient] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [queuedCallers, setQueuedCallers] = useState<any[]>([]);
  const [dismissedQueueIds, setDismissedQueueIds] = useState<string[]>([]);
  const [queuePopupForcedOpen, setQueuePopupForcedOpen] = useState(false);
  const [processingQueueId, setProcessingQueueId] = useState<string | null>(null);
  const [patientQueueAck, setPatientQueueAck] = useState<boolean>(initialQueuedAcknowledged);
  const [isDisconnectingQueue, setIsDisconnectingQueue] = useState(false);

  // Chat state
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    content: string;
    createdAt: string;
  }>>([]);
  const [inputMessage, setInputMessage] = useState('');

  // Doctor Prescription Form state
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState<MedicationItem[]>([
    { name: '', dosage: '', frequency: 'Once daily (after food)', duration: '5 days', instructions: '' },
  ]);
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [isSubmittingRx, setIsSubmittingRx] = useState(false);

  // Doctor Consented Patient Medical History state
  const [patientHistory, setPatientHistory] = useState<any | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [viewingHistoryRecord, setViewingHistoryRecord] = useState<any | null>(null);

  const loadPatientHistory = async (targetPatientId: string) => {
    if (!targetPatientId) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const summary = await patientApi.getConsentedSummary(targetPatientId);
      setPatientHistory(summary);
    } catch (err: any) {
      console.warn('[TeleConsult] Failed to load patient history:', err);
      setHistoryError(err?.message || 'Unable to load patient medical history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (role !== 'doctor') return;
    const pid = consultation?.patientId || consultation?.patient_id;
    if (pid) {
      loadPatientHistory(pid);
    }
  }, [role, consultation?.patientId, consultation?.patient_id]);

  // Refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteMediaStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const lowDataModeRef = useRef(false);

  // Track incoming/queued callers for the doctor while in an active call
  useEffect(() => {
    if (role !== 'doctor' || !user?.id || callEnded) {
      setQueuedCallers([]);
      return;
    }
    const unsub = cloudDb.subscribeDoctorWaitingCalls(
      user.id,
      (calls) => {
        const others = calls.filter(
          (c) =>
            c.id !== consultationId &&
            (c.status === 'in_queue' || c.status === 'requested')
        );
        setQueuedCallers(others);
        setDismissedQueueIds((prev) => prev.filter((id) => others.some((c) => c.id === id)));
      },
      user.email,
      consultation?.doctorMetaId
    );
    return () => unsub();
  }, [role, user?.id, user?.email, consultation?.doctorMetaId, consultationId, callEnded]);

  // Derived active popup caller for the doctor
  const activePopupCaller =
    role === 'doctor' && !callEnded && queuedCallers.length > 0
      ? queuePopupForcedOpen
        ? queuedCallers[0]
        : queuedCallers.find((c) => !dismissedQueueIds.includes(c.id)) || null
      : null;

  const handleDismissQueuePopup = (callerId?: string) => {
    setQueuePopupForcedOpen(false);
    if (callerId) {
      setDismissedQueueIds((prev) => (prev.includes(callerId) ? prev : [...prev, callerId]));
    } else {
      setDismissedQueueIds(queuedCallers.map((c) => c.id));
    }
  };

  const handleDeclineQueuedCaller = async (caller: any) => {
    if (!caller?.id) return;
    setProcessingQueueId(caller.id);
    try {
      await consultationApi.decline(caller.id);
      setQueuedCallers((prev) => prev.filter((c) => c.id !== caller.id));
      setDismissedQueueIds((prev) => prev.filter((id) => id !== caller.id));
      setQueuePopupForcedOpen(false);
    } catch (err: any) {
      alert(err.message || 'Failed to decline queued caller.');
    } finally {
      setProcessingQueueId(null);
    }
  };

  const handleMoveCallerToQueue = async (caller: any) => {
    if (!caller?.id) return;
    setProcessingQueueId(caller.id);
    try {
      await consultationApi.moveToQueue(caller.id);
      setQueuedCallers((prev) =>
        prev.map((c) => (c.id === caller.id ? { ...c, status: 'in_queue', doctorBusy: true } : c))
      );
      handleDismissQueuePopup(caller.id);
    } catch (err: any) {
      alert(err.message || 'Failed to move caller into queue.');
    } finally {
      setProcessingQueueId(null);
    }
  };

  const handlePatientDisconnectFromQueue = async () => {
    setIsDisconnectingQueue(true);
    await handleForceQuit();
    setIsDisconnectingQueue(false);
  };

  // 1. Body Scroll Lock, Hide AI Assistant During Call, & Esc Key
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.dataset.inCall = 'true';
    window.dispatchEvent(new Event('sushriq-call-state'));

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (window.confirm('Do you want to end this tele-consultation session?')) {
          handleEndCall();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      delete document.body.dataset.inCall;
      window.dispatchEvent(new Event('sushriq-call-state'));
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Auto-close tab/window for BOTH Doctor and Patient when call ends
  useEffect(() => {
    if (!callEnded) return;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (peerConnectionRef.current && peerConnectionRef.current.signalingState !== 'closed') {
      peerConnectionRef.current.close();
    }
    const closeTimer = setTimeout(() => {
      onClose();
    }, 300);
    return () => clearTimeout(closeTimer);
  }, [callEnded]);

  // If either peer closes the browser tab/window abruptly, mark consultation ended so Doctor waiting room clears
  useEffect(() => {
    const handleTabUnload = () => {
      if (!callEnded) {
        consultationApi.end(consultationId).catch(() => {});
      }
    };
    window.addEventListener('pagehide', handleTabUnload);
    window.addEventListener('beforeunload', handleTabUnload);
    return () => {
      window.removeEventListener('pagehide', handleTabUnload);
      window.removeEventListener('beforeunload', handleTabUnload);
    };
  }, [consultationId, callEnded]);

  // 2. Timer for Call Duration
  useEffect(() => {
    if (callEnded) return;
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callEnded]);

  // 3. Format Call Timer (mm:ss)
  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 4. Load Consultation Details & Prior Chat Messages
  useEffect(() => {
    let isMounted = true;
    async function loadInitial() {
      try {
        const c = await consultationApi.get(consultationId);
        if (isMounted && c) {
          setConsultation(c);
          if (c.status === 'ended' || c.status === 'declined' || c.status === 'missed') {
            setCallEnded(true);
          }
        }
        const msgs = await consultationApi.getMessages(consultationId);
        if (isMounted && msgs) {
          setChatMessages(
            msgs.map((m: any) => ({
              id: m.id,
              senderId: m.sender_id,
              senderName: m.sender_name,
              senderRole: m.sender_role,
              content: m.content,
              createdAt: m.created_at,
            }))
          );
        }
      } catch (err) {
        console.warn('[TeleConsult] Initial fetch error:', err);
      }
    }
    loadInitial();
    return () => {
      isMounted = false;
    };
  }, [consultationId]);

  // 5. Initialize End-to-End Encrypted WebRTC (DTLS-SRTP) with Dual-Path Signaling & High-Latency Resilience
  useEffect(() => {
    let isMounted = true;
    let lastAppliedOfferSdp = '';
    let lastAppliedAnswerSdp = '';
    let activeProfile: NetworkProfile = lowDataModeRef.current ? 'poor' : 'good';
    let disconnectedTimer: ReturnType<typeof setTimeout> | null = null;
    let iceRestartInFlight = false;
    const seenCandidates = new Set<string>();
    const pendingCandidates: RTCIceCandidateInit[] = [];

    const customTurnUrl = import.meta.env.VITE_TURN_URL as string | undefined;
    const customTurnUser = import.meta.env.VITE_TURN_USERNAME as string | undefined;
    const customTurnCred = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

    const iceServers: RTCIceServer[] = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ];
    if (customTurnUrl && customTurnUser && customTurnCred) {
      iceServers.push({
        urls: customTurnUrl,
        username: customTurnUser,
        credential: customTurnCred,
      });
    }

    const pc = new RTCPeerConnection({
      iceServers,
      iceCandidatePoolSize: 4,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    peerConnectionRef.current = pc;

    const remoteStream = new MediaStream();
    remoteMediaStreamRef.current = remoteStream;

    const sendWsSignal = (signal: Record<string, any>) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'SIGNAL', consultationId, signal }));
        } catch {
          // ignore WS send errors; Firestore acts as backup
        }
      }
    };

    const flushPendingCandidates = async () => {
      while (pendingCandidates.length > 0 && pc.remoteDescription) {
        const cand = pendingCandidates.shift();
        if (cand) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
      }
    };

    const handleIncomingCandidate = async (cand: RTCIceCandidateInit) => {
      if (!isMounted || pc.signalingState === 'closed' || !cand?.candidate) return;
      if (seenCandidates.has(cand.candidate)) return;
      seenCandidates.add(cand.candidate);
      try {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } else {
          pendingCandidates.push(cand);
        }
      } catch {
        // ignore stale ICE candidate
      }
    };

    const createAndSendOffer = async (iceRestart = false) => {
      if (!isMounted || pc.signalingState === 'closed') return;
      if (iceRestart && iceRestartInFlight) return;
      if (iceRestart) iceRestartInFlight = true;
      try {
        const offer = await pc.createOffer({
          iceRestart,
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        const tunedSdp = tuneSdpForHighLatency(offer.sdp || '');
        const tunedOffer: RTCSessionDescriptionInit = { type: offer.type, sdp: tunedSdp };
        await pc.setLocalDescription(tunedOffer);
        await applySenderBitrateProfile(pc, lowDataModeRef.current ? 'poor' : activeProfile);

        const payload = { type: tunedOffer.type, sdp: tunedOffer.sdp, updatedAt: Date.now() };
        sendWsSignal({ kind: 'offer', offer: payload });
        await cloudDb.updateConsultationSignal(consultationId, { offer: payload }).catch(() => {});
      } catch (offerErr) {
        console.error('[WebRTC] Create offer error:', offerErr);
      } finally {
        iceRestartInFlight = false;
      }
    };

    const handleIncomingOffer = async (offerData: { type: RTCSdpType; sdp: string }) => {
      if (role !== 'doctor' || !offerData?.sdp || !isMounted || pc.signalingState === 'closed') return;
      if (offerData.sdp === lastAppliedOfferSdp) return;
      lastAppliedOfferSdp = offerData.sdp;

      await mediaReadyPromise;
      if (!isMounted || (pc.signalingState as string) === 'closed') return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offerData));
        await flushPendingCandidates();
        const answer = await pc.createAnswer();
        const tunedSdp = tuneSdpForHighLatency(answer.sdp || '');
        const tunedAnswer: RTCSessionDescriptionInit = { type: answer.type, sdp: tunedSdp };
        await pc.setLocalDescription(tunedAnswer);
        await applySenderBitrateProfile(pc, lowDataModeRef.current ? 'poor' : activeProfile);

        const payload = { type: tunedAnswer.type, sdp: tunedAnswer.sdp, updatedAt: Date.now() };
        sendWsSignal({ kind: 'answer', answer: payload });
        await cloudDb
          .updateConsultationSignal(consultationId, {
            answer: payload,
            status: 'in_progress',
          })
          .catch(() => {});
      } catch (sigErr) {
        lastAppliedOfferSdp = '';
        console.error('[WebRTC] Doctor answer error:', sigErr);
      }
    };

    const handleIncomingAnswer = async (answerData: { type: RTCSdpType; sdp: string }) => {
      if (role !== 'patient' || !answerData?.sdp || !isMounted || pc.signalingState === 'closed') return;
      if (answerData.sdp === lastAppliedAnswerSdp) return;
      await offerSentPromise;
      if (!isMounted || (pc.signalingState as string) === 'closed') return;
      if (pc.signalingState !== 'have-local-offer') return;
      lastAppliedAnswerSdp = answerData.sdp;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answerData));
        await flushPendingCandidates();
        await applySenderBitrateProfile(pc, lowDataModeRef.current ? 'poor' : activeProfile);
      } catch (sigErr) {
        lastAppliedAnswerSdp = '';
        console.error('[WebRTC] Patient answer apply error:', sigErr);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!isMounted) return;
      const state = pc.iceConnectionState;
      setIceState(state);

      if (disconnectedTimer) {
        clearTimeout(disconnectedTimer);
        disconnectedTimer = null;
      }

      if (state === 'failed') {
        if (role === 'patient') {
          createAndSendOffer(true);
        }
      } else if (state === 'disconnected') {
        // Under high latency, ICE can briefly dip to 'disconnected'; wait 4.5s before restarting ICE
        disconnectedTimer = setTimeout(() => {
          if (isMounted && pc.iceConnectionState === 'disconnected' && role === 'patient') {
            createAndSendOffer(true);
          }
        }, 4500);
      }
    };

    pc.ontrack = (event) => {
      const targetStream =
        event.streams && event.streams[0]
          ? event.streams[0]
          : (() => {
              if (event.track && !remoteStream.getTracks().some((t) => t.id === event.track.id)) {
                remoteStream.addTrack(event.track);
              }
              return remoteStream;
            })();

      remoteMediaStreamRef.current = targetStream;

      if (event.track.kind === 'audio') {
        setRemoteAudioActive(true);
      }

      if (remoteVideoRef.current) {
        if (remoteVideoRef.current.srcObject !== targetStream) {
          remoteVideoRef.current.srcObject = targetStream;
        }
        remoteVideoRef.current
          .play()
          .then(() => {
            if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
              setRemoteStreamActive(true);
            }
          })
          .catch(() => {
            if (remoteVideoRef.current) {
              remoteVideoRef.current.muted = true;
              remoteVideoRef.current.play().catch(() => {});
              setRemoteAudioBlocked(true);
            }
          });
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const json = event.candidate.toJSON();
        sendWsSignal({ kind: 'candidate', candidate: json });
        cloudDb.addIceCandidate(consultationId, role, json).catch(() => {});
      }
    };

    // Setup audio/video tracks with high-latency friendly defaults & graceful fallback
    const mediaReadyPromise = (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('MediaDevices API is not supported in this browser environment.');
        }

        let stream: MediaStream | null = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: 'user',
              width: { ideal: 640, max: 1280 },
              height: { ideal: 480, max: 720 },
              frameRate: { ideal: 24, max: 24 },
            },
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user' },
              audio: true,
            });
          } catch {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            } catch {
              stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              if (isMounted) setVideoDisabled(true);
            }
          }
        }

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => {});
        }

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream!);
        });

        await applySenderBitrateProfile(pc, lowDataModeRef.current ? 'poor' : activeProfile);
      } catch (err: any) {
        console.warn('[TeleConsult] Local media capture note:', err.message);
        if (isMounted) {
          setMediaError(
            'Camera/Mic not detected or permission denied. Check browser permissions to enable live video.'
          );
        }
      }
    })();

    let offerSentPromise: Promise<void> = Promise.resolve();

    if (role === 'patient') {
      offerSentPromise = mediaReadyPromise.then(() => createAndSendOffer(false));
    }

    // Local WebSocket Dual-Path Signaling (works even offline/LAN without Firebase)
    let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    const connectWs = () => {
      if (!isMounted || typeof window === 'undefined') return;
      const isLocalBackend =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (!isLocalBackend && window.location.protocol !== 'https:' && window.location.protocol !== 'http:') {
        return;
      }
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) {
            ws.close();
            return;
          }
          ws.send(
            JSON.stringify({
              type: 'AUTH',
              userId: user?.id || `${role}-${consultationId}`,
              role,
              name: user?.name || role,
            })
          );
          ws.send(JSON.stringify({ type: 'JOIN_CONSULTATION', consultationId }));
        };

        ws.onmessage = async (event) => {
          if (!isMounted || pc.signalingState === 'closed') return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'PEER_JOINED' && role === 'patient') {
              // Peer joined or reloaded; re-send offer if not already connected
              if (pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed') {
                await mediaReadyPromise;
                createAndSendOffer(pc.signalingState !== 'stable');
              }
            } else if (msg.type === 'SIGNAL' && msg.signal) {
              const sig = msg.signal;
              if (sig.kind === 'offer' && sig.offer) {
                await handleIncomingOffer(sig.offer);
              } else if (sig.kind === 'answer' && sig.answer) {
                await handleIncomingAnswer(sig.answer);
              } else if (sig.kind === 'candidate' && sig.candidate) {
                await handleIncomingCandidate(sig.candidate);
              } else if (sig.kind === 'end_request') {
                setEndRequestedByPatient(Boolean(sig.value));
              } else if (sig.kind === 'call_ended') {
                setCallEnded(true);
              }
            } else if (msg.type === 'CHAT_MESSAGE' && msg.message) {
              const m = msg.message;
              setChatMessages((prev) => {
                if (prev.some((existing) => existing.id === m.id)) return prev;
                return [
                  ...prev,
                  {
                    id: m.id,
                    senderId: m.sender_id || m.senderId,
                    senderName: m.sender_name || m.senderName || 'Participant',
                    senderRole: m.sender_role || m.senderRole || 'patient',
                    content: m.content,
                    createdAt: m.created_at || m.createdAt || new Date().toISOString(),
                  },
                ];
              });
            }
          } catch {
            // ignore malformed WS frames
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) wsRef.current = null;
          if (isMounted && !callEnded) {
            wsReconnectTimer = setTimeout(connectWs, 3000);
          }
        };

        ws.onerror = () => {
          // Silently handled by onclose / Firestore fallback
        };
      } catch {
        // WS unavailable (e.g. serverless deployment); Firestore signaling handles everything
      }
    };
    connectWs();

    // Listen to Cloud Firestore consultation document
    const unsubConsultation = cloudDb.subscribeConsultation(consultationId, async (data) => {
      if (!isMounted || pc.signalingState === 'closed') return;

      setConsultation((prev: any) => ({
        ...(prev || {}),
        ...data,
        doctorName: data.doctorName || data.doctor_name || prev?.doctorName || prev?.doctor_name || '',
        doctor_name: data.doctor_name || data.doctorName || prev?.doctor_name || prev?.doctorName || '',
        doctorSpecialty:
          data.doctorSpecialty || data.doctor_specialty || prev?.doctorSpecialty || prev?.doctor_specialty || '',
        doctor_specialty:
          data.doctor_specialty || data.doctorSpecialty || prev?.doctor_specialty || prev?.doctorSpecialty || '',
        patientName: data.patientName || data.patient_name || prev?.patientName || prev?.patient_name || '',
        patient_name: data.patient_name || data.patientName || prev?.patient_name || prev?.patientName || '',
      }));

      setEndRequestedByPatient(Boolean(data.endRequestedByPatient));

      if (data.status === 'in_progress' || data.status === 'accepted') {
        setPatientQueueAck(false);
      }

      if (data.status === 'ended' || data.status === 'declined' || data.status === 'missed') {
        setCallEnded(true);
        return;
      }

      if (role === 'doctor' && data.offer) {
        await handleIncomingOffer(data.offer);
      }

      if (role === 'patient' && data.answer) {
        await handleIncomingAnswer(data.answer);
      }
    });

    // Listen to remote ICE candidates via Firestore
    const unsubIce = cloudDb.subscribeIceCandidates(consultationId, role, handleIncomingCandidate);

    // Real-time in-call chat listener via Firestore
    const unsubMessages = cloudDb.subscribeConsultationMessages(consultationId, (msgs) => {
      if (!isMounted) return;
      setChatMessages(
        msgs.map((m: any) => ({
          id: m.id,
          senderId: m.senderId || m.sender_id,
          senderName: m.senderName || m.sender_name || 'Participant',
          senderRole: m.senderRole || m.sender_role || 'patient',
          content: m.content,
          createdAt: m.createdAt || m.created_at,
        }))
      );
    });

    // Adaptive Bitrate & High-Latency Stats Monitor (every 2.5 seconds)
    const statsInterval = setInterval(async () => {
      if (!isMounted || pc.signalingState === 'closed') return;
      const metrics = await readConnectionMetrics(pc);
      if (!isMounted) return;
      setNetworkMetrics(metrics);

      const targetProfile: NetworkProfile = lowDataModeRef.current ? 'poor' : metrics.profile;
      if (targetProfile !== activeProfile) {
        activeProfile = targetProfile;
        await applySenderBitrateProfile(pc, targetProfile);
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(statsInterval);
      if (disconnectedTimer) clearTimeout(disconnectedTimer);
      if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
      unsubConsultation();
      unsubIce();
      unsubMessages();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (pc && pc.signalingState !== 'closed') {
        pc.close();
      }
    };
  }, [consultationId, role]);

  // Scroll chat to bottom on new message
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, activeTab]);

  // Toggle Microphone
  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach((t) => {
        t.enabled = !t.enabled;
      });
      setMicMuted(!audioTracks[0]?.enabled);
    } else {
      setMicMuted(!micMuted);
    }
  };

  // Toggle Camera
  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach((t) => {
        t.enabled = !t.enabled;
      });
      setVideoDisabled(!videoTracks[0]?.enabled);
    } else {
      setVideoDisabled(!videoDisabled);
    }
  };

  // Toggle Low-Data / High-Latency Mode (locks 110kbps + disables outgoing video if desired)
  const toggleLowDataMode = async () => {
    const next = !lowDataMode;
    lowDataModeRef.current = next;
    setLowDataMode(next);
    if (peerConnectionRef.current) {
      await applySenderBitrateProfile(
        peerConnectionRef.current,
        next ? 'poor' : networkMetrics?.profile || 'good'
      );
    }
  };

  // Send Chat Message (real-time synced via Cloud Firestore)
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const content = inputMessage.trim();
    setInputMessage('');

    try {
      await consultationApi.sendMessage(consultationId, content);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  // End Consultation (Only Doctor can cut the call; Patient sends a request to Doctor)
  const handleEndCall = async () => {
    const ws = wsRef.current;
    if (role === 'patient') {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'SIGNAL', consultationId, signal: { kind: 'end_request', value: true } }));
      }
      try {
        await cloudDb.updateConsultationSignal(consultationId, {
          endRequestedByPatient: true,
        });
        setEndRequestedByPatient(true);
      } catch (err) {
        console.error('Error requesting call end:', err);
      }
      return;
    }

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'SIGNAL', consultationId, signal: { kind: 'call_ended' } }));
    }
    try {
      await consultationApi.end(consultationId);
      setCallEnded(true);
    } catch (err) {
      console.error('Error ending consultation:', err);
      setCallEnded(true);
    }
  };

  const handleForceQuit = async () => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'SIGNAL', consultationId, signal: { kind: 'call_ended' } }));
    }
    try {
      await consultationApi.end(consultationId, 'ended_early');
    } catch {
      // ignore
    }
    setCallEnded(true);
    onClose();
  };

  const handleDismissEndRequest = async () => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'SIGNAL', consultationId, signal: { kind: 'end_request', value: false } }));
    }
    try {
      await cloudDb.updateConsultationSignal(consultationId, {
        endRequestedByPatient: false,
      });
      setEndRequestedByPatient(false);
    } catch (err) {
      console.error('Error dismissing end request:', err);
    }
  };

  // Add Medication Row (Doctor)
  const handleAddMedication = () => {
    setMedications((prev) => [
      ...prev,
      { name: '', dosage: '', frequency: 'Once daily', duration: '5 days', instructions: '' },
    ]);
  };

  // Remove Medication Row (Doctor)
  const handleRemoveMedication = (index: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== index));
  };

  // Update Medication Row
  const handleUpdateMedication = (index: number, field: keyof MedicationItem, val: string) => {
    setMedications((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  // Submit Prescription (Doctor)
  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnosis.trim()) {
      alert('Please enter a clinical diagnosis.');
      return;
    }

    const validMeds = medications.filter((m) => m.name.trim().length > 0);
    if (validMeds.length === 0) {
      alert('Please add at least one medication to the prescription.');
      return;
    }

    setIsSubmittingRx(true);
    try {
      const res = await consultationApi.createPrescription(consultationId, {
        diagnosis: diagnosis.trim(),
        medications: validMeds,
        advice: advice.trim(),
        followUpDate: followUpDate || undefined,
      });

      const rxData = {
        rxNumber: res.rxNumber,
        diagnosis,
        medications: validMeds,
        advice,
        followUpDate,
        doctorName: consultation?.doctor_name || user?.name,
      };

      setCreatedRx(rxData);
      if (onPrescriptionCreated) {
        onPrescriptionCreated(rxData);
      }

      const pid = consultation?.patientId || consultation?.patient_id;
      if (pid) {
        loadPatientHistory(pid);
      }

      setActiveTab('rx');
    } catch (err: any) {
      alert(err.message || 'Failed to save e-prescription.');
    } finally {
      setIsSubmittingRx(false);
    }
  };

  const patientName = consultation?.patientName || consultation?.patient_name || 'Patient';
  const patientDetails = `${consultation?.patient_age || 34} yrs • ${consultation?.patient_gender || 'Male'} • Blood group ${consultation?.patient_blood_group || 'O+'}`;
  const doctorName = consultation?.doctorName || consultation?.doctor_name || 'Attending Specialist';
  const doctorSpecialty = consultation?.doctorSpecialty || consultation?.doctor_specialty || 'Specialist';

  const toggleBrowserFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      className={
        isFullPage
          ? 'fixed inset-0 z-50 bg-white flex flex-col text-left overflow-hidden h-[100dvh]'
          : 'fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200'
      }
    >
      <div
        className={
          isFullPage
            ? 'w-full h-full flex flex-col overflow-hidden text-left bg-white'
            : 'bg-white rounded-none sm:rounded-2xl w-full max-w-5xl h-[100dvh] sm:h-[90vh] sm:max-h-[850px] flex flex-col shadow-2xl border-0 sm:border border-[#E8ECF3] overflow-hidden text-left'
        }
      >
        
        {/* Header Bar */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3.5 border-b border-[#E8ECF3] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 w-full sm:w-auto">
            <div className="w-8 h-8 rounded-lg bg-[#FFF4ED] text-[#FF5C00] flex items-center justify-center font-bold text-xs border border-[#FFD8C2] shrink-0">
              Rx
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-[13px] sm:text-[14px] font-semibold text-[#0F172A] truncate">
                  Sushriq Virtual Tele-Clinic
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  {callEnded ? 'Ended' : role === 'patient' && consultation?.status === 'in_queue' ? 'In Queue' : 'Live'}
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] text-[#64748B] truncate">
                {role === 'doctor'
                  ? `Patient: ${patientName} (${patientDetails})`
                  : `Physician: ${doctorName} · ${doctorSpecialty}`}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white border border-[#E8ECF3] text-[11px] sm:text-[12px] font-mono text-[#0F172A]">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatDuration(callDuration)}</span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleBrowserFullscreen}
                className="text-xs"
              >
                Fullscreen
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={callEnded ? onClose : role === 'patient' && endRequestedByPatient ? handleForceQuit : handleEndCall}
                className="text-xs"
              >
                {callEnded ? 'Close' : role === 'patient' && endRequestedByPatient ? 'Force exit' : 'Exit window'}
              </Button>
            </div>
          </div>
        </div>

        {/* Red Top Banner for Doctor when another patient is waiting in queue */}
        {role === 'doctor' && !callEnded && queuedCallers.length > 0 && (
          <div
            role="alert"
            className="px-4 py-2.5 bg-red-600 text-white text-[12px] sm:text-[13px] flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-sm"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-white animate-ping shrink-0" />
              <PhoneCall className="w-4 h-4 shrink-0 text-white" />
              <span className="truncate">
                <strong>{queuedCallers.length}</strong>{' '}
                {queuedCallers.length === 1 ? 'patient is' : 'patients are'} waiting in queue:{' '}
                <strong className="font-semibold">
                  {queuedCallers.map((c) => c.patientName || c.patient_name || 'Patient').join(', ')}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQueuePopupForcedOpen(true)}
              className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 border border-white/40 text-white text-[11px] sm:text-[12px] font-semibold cursor-pointer shrink-0 transition-colors"
            >
              Manage queue
            </button>
          </div>
        )}

        {/* Waiting-in-Queue Banner for Patient after acknowledging busy popup */}
        {role === 'patient' && !callEnded && consultation?.status === 'in_queue' && patientQueueAck && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-[12px] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                {doctorName} is currently in another consultation. You are waiting in the queue and will connect automatically when available.
              </span>
            </div>
            <button
              type="button"
              onClick={handlePatientDisconnectFromQueue}
              disabled={isDisconnectingQueue}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer border-0 shrink-0 disabled:opacity-50"
            >
              {isDisconnectingQueue ? 'Disconnecting...' : 'Disconnect'}
            </button>
          </div>
        )}

        {/* Media Warning Banner if camera/mic blocked */}
        {mediaError && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-[12px] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{mediaError}</span>
          </div>
        )}

        {/* Patient End-Call Request Banner */}
        {endRequestedByPatient && !callEnded && role === 'doctor' && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-amber-950">
            <span className="font-medium">
              {patientName} is requesting to end this consultation call.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDismissEndRequest}
                className="px-3 py-1 rounded-md border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 font-medium cursor-pointer"
              >
                Keep call active
              </button>
              <button
                type="button"
                onClick={handleEndCall}
                className="px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-medium cursor-pointer border-0"
              >
                Approve &amp; end call
              </button>
            </div>
          </div>
        )}

        {endRequestedByPatient && !callEnded && role === 'patient' && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-[12px] font-medium">
            End-call request sent to {doctorName}. Waiting for the doctor to end the consultation.
          </div>
        )}

        {/* Main Workspace (Two-column layout on Desktop, scrollable stack on Mobile) */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          
          {/* Left Column: Video Feeds & Controls */}
          <div className="w-full h-[46dvh] min-h-[260px] sm:h-[52dvh] md:h-auto md:min-h-0 shrink-0 md:shrink md:w-7/12 lg:w-2/3 bg-[#0B1120] flex flex-col justify-between p-2.5 sm:p-4 relative overflow-hidden">
            
            {/* Video Streams Canvas */}
            <div className="flex-1 min-h-[150px] md:min-h-[240px] relative rounded-xl overflow-hidden bg-[#1E293B] flex items-center justify-center">
              {/* Remote Peer Video Stream */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                onLoadedMetadata={() => {
                  if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
                    setRemoteStreamActive(true);
                  }
                }}
                onCanPlay={() => {
                  if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
                    setRemoteStreamActive(true);
                  }
                }}
                onResize={() => {
                  if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
                    setRemoteStreamActive(true);
                  }
                }}
                onLoadedData={() => {
                  if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
                    setRemoteStreamActive(true);
                  }
                }}
                onPlaying={() => {
                  if (remoteVideoRef.current && remoteVideoRef.current.videoWidth > 0) {
                    setRemoteStreamActive(true);
                  }
                }}
                className="w-full h-full object-cover"
              />

              {/* Centered placeholder ONLY before remote video connects */}
              {!remoteStreamActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white pointer-events-none p-4 text-center">
                  <div className="w-20 h-20 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-2xl font-bold mb-3 shadow-inner">
                    {role === 'doctor'
                      ? patientName.split(' ').map((n) => n[0]).join('').slice(0, 2)
                      : doctorName.replace('Dr. ', '').split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="text-[15px] font-medium text-slate-100">
                    {role === 'doctor' ? patientName : doctorName}
                  </div>
                  <div className="text-[12px] text-slate-400 mt-0.5">
                    {role === 'doctor' ? patientDetails : doctorSpecialty}
                  </div>
                  <div className="mt-3 text-[11px] text-slate-300 bg-black/40 px-3 py-1 rounded-full border border-white/10">
                    {role === 'patient' && consultation?.status === 'in_queue'
                      ? 'In Queue — Doctor is currently on another call. You will connect when available.'
                      : (iceState === 'connected' || iceState === 'completed') && remoteAudioActive
                      ? 'Audio connected — video paused or buffering on slow network'
                      : iceState === 'connected' || iceState === 'completed'
                      ? 'Audio/Video connected — waiting for camera frames...'
                      : iceState === 'disconnected'
                      ? 'High latency detected — stabilizing connection...'
                      : iceState === 'failed'
                      ? 'Network/NAT blocked direct video — restarting ICE...'
                      : `Connecting encrypted video (${iceState})...`}
                  </div>
                </div>
              )}

              {/* Live Network Latency & Adaptive Bitrate Pill */}
              {(iceState === 'connected' || iceState === 'completed' || networkMetrics?.rttMs !== null) && (
                <div
                  className={`absolute top-4 left-4 px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 border backdrop-blur-sm pointer-events-none ${
                    lowDataMode || networkMetrics?.profile === 'poor'
                      ? 'bg-amber-950/80 text-amber-200 border-amber-500/40'
                      : networkMetrics?.profile === 'high-latency'
                      ? 'bg-orange-950/80 text-orange-200 border-orange-500/40'
                      : 'bg-black/60 text-emerald-200 border-emerald-500/30'
                  }`}
                >
                  <Wifi className="w-3 h-3" />
                  <span>
                    {networkMetrics?.rttMs !== null && networkMetrics?.rttMs !== undefined
                      ? `${networkMetrics.rttMs}ms`
                      : 'Live'}
                    {' · '}
                    {lowDataMode
                      ? 'Low-Data Mode'
                      : networkMetrics?.profile === 'poor'
                      ? 'Poor Network (Adaptive 110kbps)'
                      : networkMetrics?.profile === 'high-latency'
                      ? 'High Latency (Adaptive 280kbps)'
                      : 'HD Adaptive'}
                  </span>
                </div>
              )}

              {/* Bottom-left peer label after call is lifted */}
              {remoteStreamActive && (
                <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-black/60 border border-white/10 text-white pointer-events-none">
                  <div className="text-[13px] font-medium leading-tight">
                    {role === 'doctor' ? patientName : doctorName}
                  </div>
                  <div className="text-[11px] text-slate-300 leading-tight">
                    {role === 'doctor' ? 'Patient' : 'Doctor'} &middot; Encrypted live
                  </div>
                </div>
              )}

              {remoteAudioBlocked && (
                <button
                  type="button"
                  onClick={() => {
                    if (remoteVideoRef.current) {
                      remoteVideoRef.current.muted = false;
                      remoteVideoRef.current.play().catch(() => {});
                    }
                    setRemoteAudioBlocked(false);
                  }}
                  className="absolute top-12 left-4 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[12px] font-medium shadow-md cursor-pointer border-0 z-10"
                >
                  Tap to enable remote audio
                </button>
              )}

              {/* Local Picture-in-Picture Video */}
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-24 sm:w-36 md:w-40 aspect-video rounded-lg overflow-hidden bg-[#0F172A] border border-white/20 shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${videoDisabled ? 'hidden' : 'block'}`}
                />
                {videoDisabled && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-800 text-slate-300 text-[10px] sm:text-[11px] pb-4">
                    Video paused
                  </div>
                )}
                <div className="absolute bottom-1 left-2 text-[10px] text-white/80 font-medium drop-shadow">
                  You ({role === 'doctor' ? 'Doctor' : 'Patient'})
                </div>
              </div>
            </div>

            {/* Bottom Call Action Toolbar */}
            <div className="pt-2.5 sm:pt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    micMuted
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={toggleVideo}
                  aria-label={videoDisabled ? 'Enable camera' : 'Disable camera'}
                  className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    videoDisabled
                      ? 'bg-red-600 text-white border-red-500'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {videoDisabled ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={toggleLowDataMode}
                  title="Low-Data Mode: reduces video bitrate to keep audio crystal clear on high-latency networks"
                  className={`px-2.5 py-2 rounded-lg border text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                    lowDataMode
                      ? 'bg-amber-600 text-white border-amber-500'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{lowDataMode ? 'Low-Data On' : 'Low-Data'}</span>
                </button>
              </div>

              {/* Doctor ends call; Patient sends end-call request or Force quits */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {role === 'patient' && (
                  <button
                    type="button"
                    onClick={handleForceQuit}
                    className="px-2.5 sm:px-3 py-2 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[12px] sm:text-[13px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    Force quit
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleEndCall}
                  disabled={callEnded || (role === 'patient' && endRequestedByPatient)}
                  className="px-3 sm:px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[12px] sm:text-[13px] font-medium flex items-center gap-1.5 sm:gap-2 transition-colors shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4 shrink-0" />
                  <span>
                    {role === 'doctor'
                      ? 'End call'
                      : endRequestedByPatient
                      ? 'End requested'
                      : 'Request end'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Only Chat & Prescription during call */}
          <div className="w-full flex-1 min-h-[300px] md:min-h-0 md:h-full md:w-5/12 lg:w-1/3 flex flex-col bg-white border-t md:border-t-0 md:border-l border-[#E8ECF3] overflow-hidden">
            
            {/* Tabs Header */}
            <div className="flex border-b border-[#E8ECF3] bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`flex-1 py-2.5 text-[12px] font-medium border-b-2 text-center transition-colors ${
                  activeTab === 'video'
                    ? 'border-[#2563EB] text-[#2563EB] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                In-call chat
              </button>

              {role === 'doctor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`flex-1 py-2.5 text-[12px] font-medium border-b-2 text-center transition-colors ${
                    activeTab === 'history'
                      ? 'border-[#2563EB] text-[#2563EB] bg-white'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  History{patientHistory?.records?.length ? ` (${patientHistory.records.length})` : ''}
                </button>
              )}

              {role === 'doctor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('rx')}
                  className={`flex-1 py-2.5 text-[12px] font-medium border-b-2 text-center transition-colors ${
                    activeTab === 'rx'
                      ? 'border-[#2563EB] text-[#2563EB] bg-white'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Issue e-Rx
                </button>
              )}
            </div>

            {/* Tab 1: Live In-Call Chat */}
            {activeTab === 'video' && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="flex-1 p-3 overflow-y-auto space-y-2.5">
                  {chatMessages.length === 0 ? (
                    <div className="text-center py-12 text-[#94A3B8] text-[12px]">
                      No messages yet. Send a note or symptom update below.
                    </div>
                  ) : (
                    chatMessages.map((msg) => {
                      const isMe = msg.senderId === user?.id || (role === 'doctor' && msg.senderRole === 'doctor');
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] p-2.5 rounded-xl text-[13px] leading-relaxed ${
                              isMe
                                ? 'bg-[#2563EB] text-white rounded-tr-none'
                                : 'bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] rounded-tl-none'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 mb-1 font-sans">
                              <span className="font-semibold">{isMe ? 'You' : msg.senderName}</span>
                              <span>
                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatBottomRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t border-[#E8ECF3] bg-white flex gap-2 shrink-0">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Type symptom or clinical instruction..."
                    className="flex-1 min-w-0 h-9 px-3 text-[13px] rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                  />
                  <Button type="submit" size="sm" variant="primary" disabled={!inputMessage.trim()}>
                    <Send className="w-3.5 h-3.5" />
                  </Button>
                </form>
              </div>
            )}

            {/* Tab 2: Doctor View — Consented Patient Medical History */}
            {activeTab === 'history' && role === 'doctor' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 text-left">
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-[11.5px] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Shield className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">Consented access active for this live consultation</span>
                  </div>
                  {(consultation?.patientId || consultation?.patient_id) && (
                    <button
                      type="button"
                      onClick={() => loadPatientHistory(consultation?.patientId || consultation?.patient_id)}
                      disabled={historyLoading}
                      className="text-emerald-800 hover:text-emerald-950 font-medium inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer shrink-0 disabled:opacity-50"
                      title="Refresh medical history"
                    >
                      <RefreshCw className={`w-3 h-3 ${historyLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  )}
                </div>

                {historyLoading && !patientHistory ? (
                  <div className="text-center py-10 text-[12px] text-[#64748B]">
                    Loading patient medical history...
                  </div>
                ) : historyError ? (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-[12px] text-red-700 space-y-2">
                    <div className="flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{historyError}</span>
                    </div>
                    {(consultation?.patientId || consultation?.patient_id) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => loadPatientHistory(consultation?.patientId || consultation?.patient_id)}
                      >
                        Retry
                      </Button>
                    )}
                  </div>
                ) : !patientHistory ? (
                  <div className="text-center py-10 text-[12px] text-[#64748B]">
                    No patient profile linked to this consultation yet.
                  </div>
                ) : (
                  <>
                    {/* Safety Summary: Allergies, Chronic Conditions, Implanted Devices */}
                    <div className="p-3 rounded-lg border border-[#E8ECF3] bg-[#F8FAFC] space-y-2 text-[12px]">
                      <div className="font-semibold text-[#0F172A] flex items-center justify-between gap-2">
                        <span>{patientHistory.name || patientName}</span>
                        <span className="font-mono text-[11px] text-[#2563EB]">
                          {patientHistory.universalHealthId || patientHistory.universal_health_id || ''}
                        </span>
                      </div>

                      {Array.isArray(patientHistory.allergies) && patientHistory.allergies.length > 0 && (
                        <div className="p-2 rounded-md bg-red-50 border border-red-200 text-red-800 space-y-0.5">
                          <div className="font-semibold flex items-center gap-1 text-[11.5px]">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                            <span>Allergies</span>
                          </div>
                          <div className="text-[11.5px]">
                            {patientHistory.allergies
                              .map((a: any) =>
                                typeof a === 'string'
                                  ? a
                                  : `${a.allergen}${a.severity ? ` (${a.severity})` : ''}`
                              )
                              .join(', ')}
                          </div>
                        </div>
                      )}

                      {Array.isArray(patientHistory.chronicConditions) &&
                        patientHistory.chronicConditions.length > 0 && (
                          <div className="text-[11.5px] text-[#1E293B]">
                            <span className="font-semibold text-[#0F172A]">Conditions: </span>
                            {patientHistory.chronicConditions.join(', ')}
                          </div>
                        )}

                      {Array.isArray(patientHistory.implantedDevices) &&
                        patientHistory.implantedDevices.length > 0 && (
                          <div className="text-[11.5px] text-[#1E293B]">
                            <span className="font-semibold text-[#0F172A]">Implants: </span>
                            {patientHistory.implantedDevices.join(', ')}
                          </div>
                        )}

                      {Array.isArray(patientHistory.activeMedications) &&
                        patientHistory.activeMedications.length > 0 && (
                          <div className="pt-1.5 border-t border-[#E2E8F0] space-y-1">
                            <span className="font-semibold text-[#0F172A] block text-[11.5px]">
                              Current Medications
                            </span>
                            <ul className="list-disc list-inside text-[11.5px] text-[#1E293B] space-y-0.5">
                              {patientHistory.activeMedications.map((m: any, idx: number) => (
                                <li key={`${m.name || 'med'}-${idx}`}>
                                  {m.name} {m.dosage ? `— ${m.dosage}` : ''}{' '}
                                  {m.frequency ? `(${m.frequency})` : ''}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>

                    {/* Medical Records Timeline */}
                    <div className="space-y-2">
                      <div className="text-[12px] font-semibold text-[#0F172A] flex items-center justify-between">
                        <span>Medical Records</span>
                        <span className="text-[11px] font-normal text-[#64748B]">
                          {(patientHistory.records || []).length} record(s)
                        </span>
                      </div>

                      {(!patientHistory.records || patientHistory.records.length === 0) ? (
                        <div className="text-center py-6 text-[12px] text-[#64748B] border border-dashed border-[#E8ECF3] rounded-lg">
                          No historical medical records uploaded yet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {patientHistory.records.map((rec: any) => (
                            <div
                              key={rec.id}
                              className="p-3 rounded-lg border border-[#E8ECF3] bg-white space-y-1.5 text-[12px]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#0F172A] capitalize">
                                    {String(rec.type || 'record').replace('_', ' ')}
                                  </div>
                                  <div className="text-[#1E293B] font-medium leading-snug">
                                    {rec.title}
                                  </div>
                                </div>
                                {(rec.fileUrl || rec.sourceFileUrl) && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="text-[11px] px-2 py-1 h-auto shrink-0"
                                    onClick={() => setViewingHistoryRecord(rec)}
                                  >
                                    <Eye className="w-3 h-3 mr-1" /> View
                                  </Button>
                                )}
                              </div>

                              <div className="text-[11px] text-[#64748B]">
                                {rec.hospitalName || 'Hospital'} &middot; {rec.doctorName || 'Attending Physician'}
                                {rec.createdAt ? ` · ${new Date(rec.createdAt).toLocaleDateString()}` : ''}
                              </div>

                              {(hasPrescriptionDetails(rec) ||
                                (rec.vitals &&
                                  (rec.vitals.bloodPressure ||
                                    rec.vitals.bp ||
                                    rec.vitals.heartRate ||
                                    rec.vitals.pulse ||
                                    rec.vitals.temperature ||
                                    rec.vitals.temp ||
                                    rec.vitals.spo2 ||
                                    rec.vitals.weight ||
                                    rec.vitals.hba1c))) && (
                                <div className="p-2 rounded bg-[#F8FAFC] border border-[#E8ECF3] text-[11px] text-[#1E293B] space-y-1.5">
                                  {rec.vitals &&
                                    (rec.vitals.bloodPressure ||
                                      rec.vitals.bp ||
                                      rec.vitals.heartRate ||
                                      rec.vitals.pulse ||
                                      rec.vitals.temperature ||
                                      rec.vitals.temp ||
                                      rec.vitals.spo2 ||
                                      rec.vitals.weight ||
                                      rec.vitals.hba1c) && (
                                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                                        {(rec.vitals.bloodPressure || rec.vitals.bp) && (
                                          <span>BP: {rec.vitals.bloodPressure || rec.vitals.bp}</span>
                                        )}
                                        {(rec.vitals.heartRate || rec.vitals.pulse) && (
                                          <span>Pulse: {rec.vitals.heartRate || rec.vitals.pulse} bpm</span>
                                        )}
                                        {(rec.vitals.temperature || rec.vitals.temp) && (
                                          <span>Temp: {rec.vitals.temperature || rec.vitals.temp}°F</span>
                                        )}
                                        {rec.vitals.spo2 && <span>SpO2: {rec.vitals.spo2}%</span>}
                                        {rec.vitals.weight && <span>Wt: {rec.vitals.weight} kg</span>}
                                        {rec.vitals.hba1c && <span>HbA1c: {rec.vitals.hba1c}</span>}
                                      </div>
                                    )}
                                  {hasPrescriptionDetails(rec) && (
                                    <PrescriptionRecordDetails record={rec} compact />
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 3: Doctor Prescription Form */}
            {activeTab === 'rx' && role === 'doctor' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-[12px] flex items-start gap-2">
                  <FileText className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    Issuing this prescription will formally register it to the patient’s Sushriq clinical record. The video call will remain active until you click End Call.
                  </span>
                </div>

                <form onSubmit={handleSubmitPrescription} className="space-y-4 text-[13px]">
                  <div>
                    <label className="block text-[12px] font-medium text-[#0F172A] mb-1">
                      Clinical diagnosis *
                    </label>
                    <input
                      type="text"
                      required
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="e.g. Essential Hypertension Grade I"
                      className="w-full h-9 px-3 rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[12px] font-medium text-[#0F172A]">
                        Medications *
                      </label>
                      <button
                        type="button"
                        onClick={handleAddMedication}
                        className="text-[11px] text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add item
                      </button>
                    </div>

                    <div className="space-y-2">
                      {medications.map((med, idx) => (
                        <div key={idx} className="p-2.5 border border-[#E8ECF3] rounded-lg bg-[#F8FAFC] space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              required
                              placeholder="Medicine Name (e.g. Telmisartan 40mg)"
                              value={med.name}
                              onChange={(e) => handleUpdateMedication(idx, 'name', e.target.value)}
                              className="flex-1 h-8 px-2.5 text-[12px] rounded border border-[#E8ECF3] bg-white"
                            />
                            {medications.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMedication(idx)}
                                className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              placeholder="Dosage (1 tab)"
                              value={med.dosage}
                              onChange={(e) => handleUpdateMedication(idx, 'dosage', e.target.value)}
                              className="h-7 px-2 text-[11px] rounded border border-[#E8ECF3] bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Frequency (OD/BD)"
                              value={med.frequency}
                              onChange={(e) => handleUpdateMedication(idx, 'frequency', e.target.value)}
                              className="h-7 px-2 text-[11px] rounded border border-[#E8ECF3] bg-white"
                            />
                            <input
                              type="text"
                              placeholder="Duration (15d)"
                              value={med.duration}
                              onChange={(e) => handleUpdateMedication(idx, 'duration', e.target.value)}
                              className="h-7 px-2 text-[11px] rounded border border-[#E8ECF3] bg-white"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#0F172A] mb-1">
                      Doctor lifestyle advice & instructions
                    </label>
                    <textarea
                      rows={2}
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                      placeholder="e.g. Maintain low-sodium diet; monitor BP weekly."
                      className="w-full p-2 text-[12px] rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#0F172A] mb-1">
                      Follow-up date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="w-full h-8 px-2 text-[12px] rounded-lg border border-[#E8ECF3] bg-white"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={isSubmittingRx}
                  >
                    {isSubmittingRx ? 'Finalizing e-Prescription...' : 'Sign & Issue e-Prescription'}
                  </Button>
                </form>
              </div>
            )}

            {/* Post-Call Prescription Receipt View */}
            {createdRx && (
              <div className="p-4 border-t border-[#E8ECF3] bg-emerald-50/80">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold text-[13px] mb-1">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Prescription Registered: {createdRx.rxNumber}</span>
                </div>
                <p className="text-[12px] text-emerald-700">
                  Diagnosis: {createdRx.diagnosis}
                </p>
                <div className="mt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      alert(`e-Prescription ${createdRx.rxNumber} printed / downloaded.`);
                      onClose();
                    }}
                  >
                    Print / Download Rx
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Doctor Incoming / Queued Caller Pop-Up Notification */}
      {activePopupCaller && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Patient waiting in queue notification"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[400px] z-[70] bg-white rounded-xl shadow-2xl border border-red-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 text-left"
        >
          {/* Red Top Banner inside notification */}
          <div className="px-4 py-2.5 bg-red-600 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
              <span className="text-[12px] font-bold uppercase tracking-wide truncate">
                {activePopupCaller.status === 'in_queue'
                  ? 'Patient Waiting in Queue'
                  : 'Incoming Call — Line Busy'}
              </span>
            </div>
            <button
              type="button"
              aria-label="Close queue notification"
              onClick={() => handleDismissQueuePopup(activePopupCaller.id)}
              className="p-1 rounded-md text-white/90 hover:text-white hover:bg-red-700 transition-colors cursor-pointer border-0 bg-transparent shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-full bg-red-50 text-red-600 border border-red-100 shrink-0">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-[#0F172A] truncate">
                  {activePopupCaller.patientName || activePopupCaller.patient_name || 'Patient'}
                </div>
                <p className="text-[12px] text-[#334155] mt-0.5">
                  {activePopupCaller.patient_age || '—'} yrs &middot; {activePopupCaller.patient_gender || '—'} &middot; Blood {activePopupCaller.patient_blood_group || '—'}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">
                  Another patient is waiting to consult you while you are in a live consultation.
                </p>
                {queuedCallers.length > 1 && (
                  <p className="text-[11px] font-medium text-red-700 mt-1">
                    +{queuedCallers.length - 1} more patient{queuedCallers.length - 1 === 1 ? '' : 's'} waiting in queue
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDeclineQueuedCaller(activePopupCaller)}
                disabled={processingQueueId === activePopupCaller.id}
                className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <X className="w-3.5 h-3.5 mr-1" />
                {processingQueueId === activePopupCaller.id ? 'Updating...' : 'Decline'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleMoveCallerToQueue(activePopupCaller)}
                disabled={processingQueueId === activePopupCaller.id}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                <Clock className="w-3.5 h-3.5 mr-1" />
                {activePopupCaller.status === 'in_queue' ? 'Keep in Queue' : 'Move to Queue'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Patient Doctor-Busy / Queue Pop-Up Notification */}
      {role === 'patient' && !callEnded && consultation?.status === 'in_queue' && !patientQueueAck && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Doctor is currently busy"
          className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden text-left animate-in fade-in duration-150">
            <div className="px-5 py-3 bg-red-600 text-white flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              <h3 className="text-[14px] font-bold">Doctor Currently Busy</h3>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-[13.5px] text-[#0F172A] leading-relaxed">
                <strong>{doctorName}</strong> is currently busy attending another live consultation.
              </p>
              <p className="text-[12.5px] text-[#475569] leading-relaxed">
                Would you like to wait in the queue until the doctor becomes available, or disconnect this call?
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePatientDisconnectFromQueue}
                  disabled={isDisconnectingQueue}
                  className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <PhoneOff className="w-3.5 h-3.5 mr-1" />
                  {isDisconnectingQueue ? 'Disconnecting...' : 'Disconnect Call'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setPatientQueueAck(true)}
                  disabled={isDisconnectingQueue}
                  className="bg-[#FF5C00] hover:bg-[#E04F00] text-white"
                >
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  Wait in Queue
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* In-Call Attachment Viewer Overlay for Medical History */}
      {viewingHistoryRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Medical record attachment"
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingHistoryRecord(null);
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[88dvh] flex flex-col overflow-hidden text-left">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[#0F172A] truncate">
                {viewingHistoryRecord.title || 'Clinical Attachment'}
              </h3>
              <button
                type="button"
                aria-label="Close attachment viewer"
                onClick={() => setViewingHistoryRecord(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer border-0 bg-transparent"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 min-h-0">
              <EmbeddedDocumentViewer
                primaryUrl={viewingHistoryRecord.fileUrl || viewingHistoryRecord.sourceFileUrl}
                docTypeLabel={viewingHistoryRecord.fileName || viewingHistoryRecord.title || 'Clinical Document'}
                hospitalName={viewingHistoryRecord.hospitalName}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
