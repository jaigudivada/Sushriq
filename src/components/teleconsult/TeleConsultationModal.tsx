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
} from 'lucide-react';
import { Button } from '../ui/Button';
import { consultationApi } from '../../lib/api';
import { cloudDb } from '../../lib/firestoreDb';
import { useAuth } from '../../context/AuthContext';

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
  onClose: () => void;
  onPrescriptionCreated?: (rx: any) => void;
}

export const TeleConsultationModal: React.FC<TeleConsultationModalProps> = ({
  consultationId,
  role,
  consultationData,
  isFullPage = false,
  onClose,
  onPrescriptionCreated,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'video' | 'chat' | 'rx' | 'summary'>('video');
  const [consultation, setConsultation] = useState<any>(consultationData || null);
  const [callEnded, setCallEnded] = useState(false);
  const [createdRx, setCreatedRx] = useState<any>(null);

  // Media & WebRTC state
  const [micMuted, setMicMuted] = useState(false);
  const [videoDisabled, setVideoDisabled] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteStreamActive, setRemoteStreamActive] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'failed'>('connecting');
  const [endRequestedByPatient, setEndRequestedByPatient] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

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

  // Refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // 1. Body Scroll Lock & Esc Key
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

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
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // 2. Timer for Call Duration & Auto-close tab when call ends
  useEffect(() => {
    if (callEnded) {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (peerConnectionRef.current && peerConnectionRef.current.signalingState !== 'closed') {
        peerConnectionRef.current.close();
      }
      const closeTimer = setTimeout(() => {
        onClose();
      }, 600);
      return () => clearTimeout(closeTimer);
    }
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
          if (c.status === 'ended') {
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

  // 5. Initialize End-to-End Encrypted WebRTC (DTLS-SRTP) via Cloud Firestore Signaling
  useEffect(() => {
    let isMounted = true;
    let lastOfferSdp = '';
    let lastAnswerSdp = '';
    let currentOfferEpoch = 0;
    const pendingCandidates: RTCIceCandidateInit[] = [];
    const remoteStream = new MediaStream();

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },
      ],
      iceCandidatePoolSize: 10,
    });
    peerConnectionRef.current = pc;

    const attachRemoteTrack = (track: MediaStreamTrack) => {
      if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
        remoteStream.addTrack(track);
      }
      if (remoteVideoRef.current) {
        if (remoteVideoRef.current.srcObject !== remoteStream) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        remoteVideoRef.current.play().catch(() => {});
      }
      if (track.kind === 'video') {
        if (!track.muted) {
          setRemoteStreamActive(true);
        }
        track.onunmute = () => {
          if (isMounted) setRemoteStreamActive(true);
        };
        track.onended = () => {
          if (isMounted && remoteStream.getVideoTracks().every((t) => t.readyState === 'ended')) {
            setRemoteStreamActive(false);
          }
        };
      }
    };

    pc.ontrack = (event) => {
      if (!isMounted) return;
      attachRemoteTrack(event.track);
      if (event.streams[0]) {
        event.streams[0].getTracks().forEach((t) => attachRemoteTrack(t));
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        cloudDb.addIceCandidate(consultationId, role, event.candidate.toJSON()).catch(() => {});
      }
    };

    const sendPatientOffer = async (iceRestart = false) => {
      if (!isMounted || pc.signalingState === 'closed' || role !== 'patient') return;
      try {
        if (iceRestart && typeof pc.restartIce === 'function') {
          pc.restartIce();
        }
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
          iceRestart,
        });
        await pc.setLocalDescription(offer);
        currentOfferEpoch = Date.now();
        lastAnswerSdp = '';
        await cloudDb.updateConsultationSignal(consultationId, {
          offer: { type: offer.type, sdp: offer.sdp },
          offerEpoch: currentOfferEpoch,
          answer: null,
          answerEpoch: null,
        });
      } catch (offerErr) {
        console.error('[WebRTC] Create offer error:', offerErr);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!isMounted) return;
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        setConnectionStatus('connected');
      } else if (state === 'disconnected') {
        setConnectionStatus('reconnecting');
      } else if (state === 'failed') {
        setConnectionStatus('failed');
        if (role === 'patient') {
          sendPatientOffer(true);
        }
      } else {
        setConnectionStatus('connecting');
      }
    };

    pc.onconnectionstatechange = () => {
      if (!isMounted) return;
      if (pc.connectionState === 'connected') {
        setConnectionStatus('connected');
      } else if (pc.connectionState === 'failed') {
        setConnectionStatus('failed');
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

    // Setup local media with graceful fallback (Video+Audio -> Audio-only -> Receive-only)
    const mediaReadyPromise = (async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaError('MediaDevices API is unavailable. Receive-only mode active.');
        setVideoDisabled(true);
        setMicMuted(true);
        if (role === 'patient') {
          pc.addTransceiver('audio', { direction: 'recvonly' });
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
        return;
      }

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 30 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (videoErr: any) {
        console.warn('[TeleConsult] Video+Audio capture failed, trying Audio-only:', videoErr?.message);
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          if (isMounted) {
            setVideoDisabled(true);
            setMediaError(
              'Camera unavailable (may be in use by another tab). Audio-only mode active — remote video will still display.'
            );
          }
        } catch (audioErr: any) {
          console.warn('[TeleConsult] Audio-only capture also failed:', audioErr?.message);
          if (isMounted) {
            setVideoDisabled(true);
            setMicMuted(true);
            setMediaError(
              'Camera/Mic not detected or permission denied. You can still view the other participant.'
            );
          }
        }
      }

      if (!isMounted) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        localStreamRef.current = stream;
        if (localVideoRef.current && stream.getVideoTracks().length > 0) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => {});
        }
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream!);
        });
      }

      // Ensure video/audio transceivers exist even if local camera/mic failed
      if (role === 'patient') {
        const hasAudio = pc.getTransceivers().some((t) => t.sender.track?.kind === 'audio' || t.receiver.track?.kind === 'audio');
        const hasVideo = pc.getTransceivers().some((t) => t.sender.track?.kind === 'video' || t.receiver.track?.kind === 'video');
        if (!hasAudio) pc.addTransceiver('audio', { direction: 'recvonly' });
        if (!hasVideo) pc.addTransceiver('video', { direction: 'recvonly' });
      }
    })();

    // Caller (Patient) creates WebRTC Offer once local media is ready
    if (role === 'patient') {
      mediaReadyPromise.then(() => sendPatientOffer(false));
    }

    // Listen to consultation document for Offer / Answer / Call End / Patient End Request
    const unsubConsultation = cloudDb.subscribeConsultation(consultationId, async (data) => {
      if (!isMounted || pc.signalingState === 'closed') return;

      setEndRequestedByPatient(Boolean(data.endRequestedByPatient));

      if (data.status === 'ended') {
        setCallEnded(true);
        return;
      }

      if (role === 'doctor' && data.offer?.sdp && data.offer.sdp !== lastOfferSdp) {
        lastOfferSdp = data.offer.sdp;
        await mediaReadyPromise;
        if (!isMounted || pc.signalingState === 'closed') return;
        try {
          if (pc.signalingState !== 'stable') {
            await pc.setLocalDescription({ type: 'rollback' } as any).catch(() => {});
          }
          await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
          await flushPendingCandidates();
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await cloudDb.updateConsultationSignal(consultationId, {
            answer: { type: answer.type, sdp: answer.sdp },
            answerEpoch: data.offerEpoch || null,
            status: 'in_progress',
          });
        } catch (sigErr) {
          console.error('[WebRTC] Doctor answer error:', sigErr);
        }
      }

      if (
        role === 'patient' &&
        data.answer?.sdp &&
        data.answer.sdp !== lastAnswerSdp &&
        pc.signalingState === 'have-local-offer' &&
        (!data.offerEpoch || !data.answerEpoch || data.answerEpoch === currentOfferEpoch)
      ) {
        lastAnswerSdp = data.answer.sdp;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
          await flushPendingCandidates();
        } catch (sigErr) {
          console.error('[WebRTC] Patient answer apply error:', sigErr);
        }
      }
    });

    // Listen to remote ICE candidates
    const unsubIce = cloudDb.subscribeIceCandidates(consultationId, role, async (cand) => {
      if (!isMounted || pc.signalingState === 'closed') return;
      try {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } else {
          pendingCandidates.push(cand);
        }
      } catch {
        // ignore stale ICE candidate
      }
    });

    // Real-time in-call chat listener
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

    return () => {
      isMounted = false;
      unsubConsultation();
      unsubIce();
      unsubMessages();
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

  // Send Chat Message (real-time synced via Cloud Firestore)
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const content = inputMessage.trim();
    setInputMessage('');

    try {
      await consultationApi.sendMessage(consultationId, content, role);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  // End Consultation (Only Doctor can cut the call; Patient sends a request to Doctor)
  const handleEndCall = async () => {
    if (role === 'patient') {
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

    try {
      await consultationApi.end(consultationId);
      setCallEnded(true);
    } catch (err) {
      console.error('Error ending consultation:', err);
      setCallEnded(true);
    }
  };

  const handleDismissEndRequest = async () => {
    try {
      await cloudDb.updateConsultationSignal(consultationId, {
        endRequestedByPatient: false,
      });
      setEndRequestedByPatient(false);
    } catch (err) {
      console.error('Error dismissing end request:', err);
    }
  };

  // Patient Force Quit: immediately stops media, closes peer connection, ends session, and exits
  const handleForceQuit = async () => {
    const confirmed = window.confirm(
      'Force quit this call immediately? Your audio/video will disconnect and the consultation window will close.'
    );
    if (!confirmed) return;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (peerConnectionRef.current && peerConnectionRef.current.signalingState !== 'closed') {
      peerConnectionRef.current.close();
    }
    try {
      await consultationApi.end(consultationId);
    } catch (err) {
      console.error('Force quit end error:', err);
    }
    setCallEnded(true);
    onClose();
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

      await handleEndCall();
      setActiveTab('rx');
    } catch (err: any) {
      alert(err.message || 'Failed to save e-prescription.');
    } finally {
      setIsSubmittingRx(false);
    }
  };

  const patientName = consultation?.patient_name || 'Rahul Mehra';
  const patientDetails = `${consultation?.patient_age || 34} yrs • ${consultation?.patient_gender || 'Male'} • Blood group ${consultation?.patient_blood_group || 'O+'}`;
  const doctorName = consultation?.doctor_name || 'Dr. Vikramaditya Reddy';
  const doctorSpecialty = consultation?.doctor_specialty || 'Interventional Cardiology';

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
          ? 'fixed inset-0 z-50 bg-white flex flex-col text-left overflow-hidden'
          : 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200'
      }
    >
      <div
        className={
          isFullPage
            ? 'w-full h-full flex flex-col overflow-hidden text-left bg-white'
            : 'bg-white rounded-2xl w-full max-w-5xl h-[90vh] max-h-[850px] flex flex-col shadow-2xl border border-[#E8ECF3] overflow-hidden text-left'
        }
      >
        
        {/* Header Bar */}
        <div className="px-5 py-3.5 border-b border-[#E8ECF3] bg-[#F8FAFC] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FFF4ED] text-[#FF5C00] flex items-center justify-center font-bold text-xs border border-[#FFD8C2]">
              Rx
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-semibold text-[#0F172A]">
                  Sushriq Virtual Tele-Clinic
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  {callEnded ? 'Session ended' : 'Encrypted consultation live'}
                </span>
              </div>
              <p className="text-[12px] text-[#64748B]">
                {role === 'doctor'
                  ? `Patient: ${patientName} (${patientDetails})`
                  : `Physician: ${doctorName} · ${doctorSpecialty}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E8ECF3] text-[12px] font-mono text-[#0F172A]">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatDuration(callDuration)}</span>
            </div>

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
              onClick={
                callEnded
                  ? onClose
                  : role === 'patient'
                  ? handleForceQuit
                  : handleEndCall
              }
              className="text-xs"
            >
              {callEnded ? 'Close' : role === 'patient' ? 'Force quit' : 'Exit window'}
            </Button>
          </div>
        </div>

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
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-[12px] font-medium flex items-center justify-between gap-3">
            <span>
              End-call request sent to {doctorName}. Waiting for the doctor to end the consultation.
            </span>
            <button
              type="button"
              onClick={handleForceQuit}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium shrink-0 cursor-pointer border-0"
            >
              Force quit now
            </button>
          </div>
        )}

        {/* Main Workspace (Two-column layout on Desktop) */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* Left Column: Video Feeds & Controls */}
          <div className="w-full md:w-7/12 lg:w-2/3 bg-[#0B1120] flex flex-col justify-between p-4 relative overflow-hidden">
            
            {/* Video Streams Canvas */}
            <div className="flex-1 relative rounded-xl overflow-hidden bg-[#1E293B] flex items-center justify-center">
              {/* Remote Peer Video Stream */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                onPlaying={() => setRemoteStreamActive(true)}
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
                    {connectionStatus === 'connected'
                      ? 'Connected · waiting for peer camera...'
                      : connectionStatus === 'reconnecting'
                      ? 'Reconnecting encrypted stream...'
                      : connectionStatus === 'failed'
                      ? 'ICE connection interrupted · retrying...'
                      : 'Connecting encrypted video...'}
                  </div>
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

              {/* Local Picture-in-Picture Video */}
              <div className="absolute top-4 right-4 w-32 sm:w-40 aspect-video rounded-lg overflow-hidden bg-[#0F172A] border border-white/20 shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${videoDisabled ? 'hidden' : 'block'}`}
                />
                {videoDisabled && (
                  <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400 text-[11px]">
                    Video paused
                  </div>
                )}
                <div className="absolute bottom-1 left-2 text-[10px] text-white/80 font-medium drop-shadow">
                  You ({role === 'doctor' ? 'Doctor' : 'Patient'})
                </div>
              </div>
            </div>

            {/* Bottom Call Action Toolbar */}
            <div className="pt-3 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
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
              </div>

              {/* Doctor ends call; Patient can request end-call or Force quit */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleEndCall}
                  disabled={callEnded || (role === 'patient' && endRequestedByPatient)}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[13px] font-medium flex items-center gap-2 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>
                    {role === 'doctor'
                      ? 'End consultation'
                      : endRequestedByPatient
                      ? 'End request sent'
                      : 'Request to end call'}
                  </span>
                </button>

                {role === 'patient' && !callEnded && (
                  <button
                    type="button"
                    onClick={handleForceQuit}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-red-700 text-slate-100 border border-slate-600 hover:border-red-500 text-[13px] font-medium transition-colors cursor-pointer"
                  >
                    Force quit
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Dynamic Workspace (Chat, Prescription, Patient Summary) */}
          <div className="w-full md:w-5/12 lg:w-1/3 flex flex-col bg-white border-l border-[#E8ECF3]">
            
            {/* Tabs Header: Only Chat & Prescription */}
            <div className="flex border-b border-[#E8ECF3] bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`flex-1 py-2.5 text-[12px] font-medium border-b-2 text-center transition-colors cursor-pointer ${
                  activeTab === 'video'
                    ? 'border-[#FF5C00] text-[#FF5C00] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                In-call chat
              </button>

              {role === 'doctor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('rx')}
                  className={`flex-1 py-2.5 text-[12px] font-medium border-b-2 text-center transition-colors cursor-pointer ${
                    activeTab === 'rx'
                      ? 'border-[#FF5C00] text-[#FF5C00] bg-white'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Issue e-Rx
                </button>
              )}
            </div>

            {/* Tab 1: Live In-Call Chat */}
            {activeTab === 'video' && (
              <div className="flex-1 flex flex-col overflow-hidden">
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

                <form onSubmit={handleSendMessage} className="p-2.5 border-t border-[#E8ECF3] bg-white flex gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Type symptom or clinical instruction..."
                    className="flex-1 h-9 px-3 text-[13px] rounded-lg border border-[#E8ECF3] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                  />
                  <Button type="submit" size="sm" variant="primary" disabled={!inputMessage.trim()}>
                    <Send className="w-3.5 h-3.5" />
                  </Button>
                </form>
              </div>
            )}

            {/* Tab 2: Doctor Prescription Form */}
            {activeTab === 'rx' && role === 'doctor' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-[12px] flex items-start gap-2">
                  <FileText className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    Issuing this prescription will formally register it to the patient’s Sushriq clinical record and conclude the consultation.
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
                          <div className="grid grid-cols-3 gap-2">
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

            {/* Tab 3: Clinical Context (Consented Health Summary) */}
            {activeTab === 'summary' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex items-start gap-2">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-[12px]">
                    Temporary clinical consent active for this tele-consultation session.
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="border border-[#E8ECF3] rounded-lg p-3 bg-[#F8FAFC]">
                    <div className="text-[11px] text-[#94A3B8] uppercase font-semibold tracking-wider mb-1">
                      Patient Demographics
                    </div>
                    <div className="font-medium text-[#0F172A]">{patientName}</div>
                    <div className="text-[12px] text-[#475569]">{patientDetails}</div>
                    <div className="text-[11px] font-mono text-[#2563EB] mt-1">
                      ABHA: {consultation?.universal_health_id || 'ABHA-2026-9021-4412'}
                    </div>
                  </div>

                  <div className="border border-[#E8ECF3] rounded-lg p-3 bg-red-50/50 border-red-100">
                    <div className="text-[11px] text-red-700 uppercase font-semibold tracking-wider mb-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                      Known Clinical Allergies
                    </div>
                    <ul className="text-[12px] text-red-900 list-disc list-inside space-y-0.5">
                      <li>Penicillin (CRITICAL: Anaphylactic reaction)</li>
                      <li>Ciprofloxacin (HIGH: Urticaria)</li>
                    </ul>
                  </div>

                  <div className="border border-[#E8ECF3] rounded-lg p-3 bg-[#F8FAFC]">
                    <div className="text-[11px] text-[#94A3B8] uppercase font-semibold tracking-wider mb-1">
                      Chronic Conditions
                    </div>
                    <p className="text-[12px] text-[#475569]">
                      Essential Hypertension &middot; Mild Dyslipidemia &middot; Coronary DES (2024)
                    </p>
                  </div>
                </div>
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
    </div>
  );
};
