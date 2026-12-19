const USER_AGENT = 'SushriqHealth/1.0 (https://sushriq.vercel.app)';
const INDIA_BBOX = '68.0,6.0,97.5,37.5';

function makeBbox(lat: number, lng: number, radiusMeters: number): string {
  const latDelta = Math.max(0.1, Math.min(0.65, radiusMeters / 111000));
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngDelta = Math.max(0.1, Math.min(0.65, radiusMeters / (111000 * cosLat)));
  return `${(lng - lngDelta).toFixed(4)},${(lat - latDelta).toFixed(4)},${(lng + lngDelta).toFixed(4)},${(lat + latDelta).toFixed(4)}`;
}

async function fetchUpstream(url: string, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const action = String(req.query?.action || '').trim();
  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  const q = String(req.query?.q || '').trim();
  const radius = Math.max(5000, Math.min(60000, Number(req.query?.radius) || 35000));

  try {
    let targetUrl = '';
    if (action === 'reverse') {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({ error: 'Valid lat and lng are required' });
        return;
      }
      targetUrl = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    } else if (action === 'search') {
      if (q.length < 2) {
        res.status(200).json({ features: [] });
        return;
      }
      targetUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=${INDIA_BBOX}`;
    } else if (action === 'hospitals' || action === 'blood-banks') {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({ error: 'Valid lat and lng are required' });
        return;
      }
      const queryTerm = action === 'blood-banks' ? 'blood bank' : 'hospital';
      const limit = action === 'blood-banks' ? 20 : 25;
      const bbox = makeBbox(lat, lng, radius);
      targetUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(queryTerm)}&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&bbox=${encodeURIComponent(bbox)}&limit=${limit}`;
    } else {
      res.status(400).json({ error: 'Invalid action' });
      return;
    }

    const data = await fetchUpstream(targetUrl, 7500);
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=86400');
    res.status(200).json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Location proxy lookup failed' });
  }
}
