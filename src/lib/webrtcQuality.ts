export type NetworkProfile = 'good' | 'high-latency' | 'poor';

export interface NetworkMetrics {
  rttMs: number | null;
  packetLossPct: number;
  jitterMs: number | null;
  profile: NetworkProfile;
}

const BITRATE_PROFILES: Record<
  NetworkProfile,
  {
    videoMaxBitrate: number;
    videoMaxFramerate: number;
    scaleResolutionDownBy: number;
    audioMaxBitrate: number;
    degradationPreference: RTCDegradationPreference;
  }
> = {
  good: {
    videoMaxBitrate: 900_000,
    videoMaxFramerate: 24,
    scaleResolutionDownBy: 1,
    audioMaxBitrate: 48_000,
    degradationPreference: 'balanced',
  },
  'high-latency': {
    videoMaxBitrate: 280_000,
    videoMaxFramerate: 15,
    scaleResolutionDownBy: 2,
    audioMaxBitrate: 28_000,
    degradationPreference: 'maintain-framerate',
  },
  poor: {
    videoMaxBitrate: 110_000,
    videoMaxFramerate: 10,
    scaleResolutionDownBy: 4,
    audioMaxBitrate: 20_000,
    degradationPreference: 'maintain-framerate',
  },
};

/**
 * Tunes Opus audio parameters in SDP for high-latency / lossy links:
 * enables in-band FEC (Forward Error Correction) and DTX (Discontinuous Transmission).
 */
export function tuneSdpForHighLatency(sdp: string): string {
  if (!sdp) return sdp;
  const lines = sdp.split('\r\n');
  let opusPayload: string | null = null;

  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (match) {
      opusPayload = match[1];
      break;
    }
  }

  if (!opusPayload) return sdp;

  const fmtpPrefix = `a=fmtp:${opusPayload} `;
  let foundFmtp = false;

  const updated = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    foundFmtp = true;
    let params = line.slice(fmtpPrefix.length);
    if (!params.includes('useinbandfec=')) params += ';useinbandfec=1';
    if (!params.includes('usedtx=')) params += ';usedtx=1';
    if (!params.includes('maxaveragebitrate=')) params += ';maxaveragebitrate=32000';
    return `${fmtpPrefix}${params}`;
  });

  if (!foundFmtp) {
    const rtpmapIdx = updated.findIndex((l) => l.startsWith(`a=rtpmap:${opusPayload} `));
    if (rtpmapIdx !== -1) {
      updated.splice(
        rtpmapIdx + 1,
        0,
        `a=fmtp:${opusPayload} minptime=10;useinbandfec=1;usedtx=1;maxaveragebitrate=32000`
      );
    }
  }

  return updated.join('\r\n');
}

/**
 * Applies adaptive bitrate, framerate, and resolution scaling to active RTP senders.
 */
export async function applySenderBitrateProfile(
  pc: RTCPeerConnection,
  profile: NetworkProfile
): Promise<void> {
  if (pc.signalingState === 'closed') return;
  const cfg = BITRATE_PROFILES[profile];

  const senders = pc.getSenders();
  await Promise.all(
    senders.map(async (sender) => {
      if (!sender.track) return;
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }

        if (sender.track.kind === 'video') {
          params.degradationPreference = cfg.degradationPreference;
          params.encodings = params.encodings.map((enc) => ({
            ...enc,
            maxBitrate: cfg.videoMaxBitrate,
            maxFramerate: cfg.videoMaxFramerate,
            scaleResolutionDownBy: cfg.scaleResolutionDownBy,
          }));
        } else if (sender.track.kind === 'audio') {
          params.encodings = params.encodings.map((enc) => ({
            ...enc,
            maxBitrate: cfg.audioMaxBitrate,
          }));
        }

        await sender.setParameters(params);
      } catch {
        // Some browsers reject specific optional parameters; ignore gracefully
      }
    })
  );
}

/**
 * Reads RTT, jitter, and packet loss from WebRTC stats to classify connection health.
 */
export async function readConnectionMetrics(pc: RTCPeerConnection): Promise<NetworkMetrics> {
  if (pc.signalingState === 'closed') {
    return { rttMs: null, packetLossPct: 0, jitterMs: null, profile: 'good' };
  }

  let rttMs: number | null = null;
  let packetsLost = 0;
  let packetsTotal = 0;
  let jitterMs: number | null = null;

  try {
    const stats = await pc.getStats();
    stats.forEach((report) => {
      if (
        report.type === 'candidate-pair' &&
        (report.nominated || report.state === 'succeeded') &&
        typeof report.currentRoundTripTime === 'number'
      ) {
        rttMs = Math.round(report.currentRoundTripTime * 1000);
      }

      if (report.type === 'inbound-rtp' && (report.kind === 'audio' || report.kind === 'video')) {
        const lost = typeof report.packetsLost === 'number' ? Math.max(0, report.packetsLost) : 0;
        const recv = typeof report.packetsReceived === 'number' ? Math.max(0, report.packetsReceived) : 0;
        packetsLost += lost;
        packetsTotal += lost + recv;
        if (typeof report.jitter === 'number') {
          const j = Math.round(report.jitter * 1000);
          jitterMs = jitterMs === null ? j : Math.max(jitterMs, j);
        }
      }

      if (report.type === 'remote-inbound-rtp' && typeof report.roundTripTime === 'number' && rttMs === null) {
        rttMs = Math.round(report.roundTripTime * 1000);
      }
    });
  } catch {
    return { rttMs: null, packetLossPct: 0, jitterMs: null, profile: 'good' };
  }

  const packetLossPct = packetsTotal > 0 ? Number(((packetsLost / packetsTotal) * 100).toFixed(1)) : 0;
  const profile = classifyNetwork(rttMs, packetLossPct, jitterMs);

  return { rttMs, packetLossPct, jitterMs, profile };
}

export function classifyNetwork(
  rttMs: number | null,
  packetLossPct: number,
  jitterMs: number | null
): NetworkProfile {
  if ((rttMs !== null && rttMs >= 500) || packetLossPct >= 6 || (jitterMs !== null && jitterMs >= 80)) {
    return 'poor';
  }
  if ((rttMs !== null && rttMs >= 200) || packetLossPct >= 2 || (jitterMs !== null && jitterMs >= 35)) {
    return 'high-latency';
  }
  return 'good';
}
