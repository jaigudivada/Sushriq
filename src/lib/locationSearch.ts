export interface GeoCoords {
  lat: number;
  lng: number;
}

export interface PlaceSuggestion {
  displayName: string;
  city: string;
  lat: number;
  lng: number;
}

export interface NearbyHospital {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  phone?: string;
}

const INDIA_BBOX = '68.0,6.0,97.5,37.5';
const reverseCache = new Map<string, { displayName: string; city: string }>();
const searchCache = new Map<string, PlaceSuggestion[]>();
const hospitalCache = new Map<string, NearbyHospital[]>();
const bloodBankCache = new Map<string, NearbyHospital[]>();

export function haversineKm(a: GeoCoords, b: GeoCoords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  return Number((R * c).toFixed(1));
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      referrerPolicy: init.referrerPolicy ?? 'no-referrer',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPhotonWithProxy(
  directUrl: string,
  proxyUrl: string,
  timeoutMs = 7000
): Promise<any> {
  try {
    return await fetchJsonWithTimeout(
      directUrl,
      { headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer' },
      timeoutMs
    );
  } catch {
    return await fetchJsonWithTimeout(
      proxyUrl,
      { headers: { Accept: 'application/json' } },
      timeoutMs
    );
  }
}

function buildPhotonAddress(p: Record<string, any> = {}): { displayName: string; city: string } {
  const parts: string[] = [];
  const pushUnique = (val: any) => {
    const s = String(val || '').trim();
    if (!s) return;
    if (!parts.some((existing) => existing.toLowerCase() === s.toLowerCase())) {
      parts.push(s);
    }
  };

  pushUnique(p.street);
  pushUnique(p.locality || p.district);
  pushUnique(p.city);
  pushUnique(p.county);
  pushUnique(p.state);
  pushUnique(p.postcode);

  // Include feature name if we didn't already get a street/locality or if it's a place/hospital name
  if (p.name && parts.length === 0) {
    pushUnique(p.name);
  } else if (
    p.name &&
    (p.type === 'city' || p.type === 'town' || p.type === 'village' || p.type === 'locality' || p.type === 'district')
  ) {
    const nameStr = String(p.name).trim();
    if (!parts.some((existing) => existing.toLowerCase() === nameStr.toLowerCase())) {
      parts.unshift(nameStr);
    }
  }

  const city = String(
    p.city ||
      ((p.type === 'city' || p.type === 'town' || p.type === 'village' || p.type === 'district') ? p.name : '') ||
      p.district ||
      p.locality ||
      p.county ||
      p.name ||
      ''
  ).trim();

  return {
    displayName: parts.join(', '),
    city,
  };
}

function makeBbox(center: GeoCoords, radiusMeters: number): string {
  const latDelta = Math.max(0.1, Math.min(0.65, radiusMeters / 111000));
  const cosLat = Math.max(0.2, Math.cos((center.lat * Math.PI) / 180));
  const lngDelta = Math.max(0.1, Math.min(0.65, radiusMeters / (111000 * cosLat)));
  const minLon = (center.lng - lngDelta).toFixed(4);
  const minLat = (center.lat - latDelta).toFixed(4);
  const maxLon = (center.lng + lngDelta).toFixed(4);
  const maxLat = (center.lat + latDelta).toFixed(4);
  return `${minLon},${minLat},${maxLon},${maxLat}`;
}

function parsePhotonFeatures(
  features: any[],
  center: GeoCoords,
  idPrefix: string,
  maxItems = 20,
  filterFn?: (props: any, name: string) => boolean
): NearbyHospital[] {
  const seen = new Set<string>();
  const list: NearbyHospital[] = [];

  for (const f of features) {
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const p = f?.properties || {};
    const name = String(p.name || '').trim();
    if (!name) continue;
    if (filterFn && !filterFn(p, name)) continue;

    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const addrParts = [p.street, p.locality || p.district, p.city, p.county, p.state, p.postcode]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    const dedupedAddr: string[] = [];
    for (const part of addrParts) {
      if (!dedupedAddr.some((e) => e.toLowerCase() === part.toLowerCase())) {
        dedupedAddr.push(part);
      }
    }

    list.push({
      id: `${idPrefix}-${p.osm_type || 'n'}-${p.osm_id || `${lat}-${lng}`}`,
      name,
      address: dedupedAddr.join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      lat,
      lng,
      distanceKm: haversineKm(center, { lat, lng }),
    });
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, maxItems);
}

function parseNominatimPois(
  rows: any[],
  center: GeoCoords,
  idPrefix: string,
  maxItems = 20
): NearbyHospital[] {
  const seen = new Set<string>();
  const list: NearbyHospital[] = [];

  for (const r of rows) {
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const rawName = String(r.name || r.display_name?.split(',')[0] || '').trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    list.push({
      id: `${idPrefix}-${r.place_id}`,
      name: rawName,
      address: String(r.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`),
      lat,
      lng,
      distanceKm: haversineKm(center, { lat, lng }),
    });
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, maxItems);
}

function parseOverpassPois(
  elements: any[],
  center: GeoCoords,
  idPrefix: string,
  maxItems = 20
): NearbyHospital[] {
  const seen = new Set<string>();
  const list: NearbyHospital[] = [];

  for (const el of elements) {
    const lat = Number(el.lat ?? el.center?.lat);
    const lng = Number(el.lon ?? el.center?.lon);
    const tags = el.tags || {};
    const name = String(tags.name || tags['name:en'] || '').trim();
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const address = [
      tags['addr:street'],
      tags['addr:suburb'] || tags['addr:locality'],
      tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
      tags['addr:postcode'],
    ]
      .filter(Boolean)
      .join(', ');

    list.push({
      id: `${idPrefix}-${el.type}-${el.id}`,
      name,
      address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      lat,
      lng,
      distanceKm: haversineKm(center, { lat, lng }),
      phone: tags.phone || tags['contact:phone'] || undefined,
    });
  }

  return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, maxItems);
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ displayName: string; city: string }> {
  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached) return cached;

  // Primary: Photon with no-referrer (fallback to /api/location proxy if blocked)
  try {
    const data = await fetchPhotonWithProxy(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
      `/api/location?action=reverse&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      6500
    );
    const first = data?.features?.[0];
    if (first?.properties) {
      const parsed = buildPhotonAddress(first.properties);
      if (parsed.displayName) {
        reverseCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch {
    // Fall through to Nominatim
  }

  // Fallback: Nominatim (may rate-limit public browser requests)
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
  const data = await fetchJsonWithTimeout(
    url,
    { headers: { Accept: 'application/json' } },
    6000
  );
  const a = data?.address || {};
  const city = a.city || a.town || a.village || a.county || a.state_district || '';
  const displayName =
    (data?.display_name && String(data.display_name)) ||
    [a.house_number, a.road, a.neighbourhood || a.suburb || a.locality, city, a.state, a.postcode]
      .filter(Boolean)
      .join(', ');
  const result = { displayName, city };
  if (displayName) reverseCache.set(cacheKey, result);
  return result;
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  // Primary: Photon (biased to India bounding box) with no-referrer + /api/location fallback
  try {
    const data = await fetchPhotonWithProxy(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=${INDIA_BBOX}`,
      `/api/location?action=search&q=${encodeURIComponent(q)}`,
      6500
    );
    const features: any[] = data?.features || [];
    const results: PlaceSuggestion[] = [];
    for (const f of features) {
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const p = f?.properties || {};
      const parsed = buildPhotonAddress(p);
      const displayName = parsed.displayName || String(p.name || q);
      const city = parsed.city || String(p.name || '').trim();
      results.push({ displayName, city, lat, lng });
    }
    if (results.length > 0) {
      searchCache.set(cacheKey, results);
      return results;
    }
  } catch {
    // Fall through to Nominatim
  }

  // Fallback: Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&addressdetails=1&q=${encodeURIComponent(
      q
    )}`;
    const rows: any[] = await fetchJsonWithTimeout(
      url,
      { headers: { Accept: 'application/json' } },
      6000
    );
    const results = rows
      .filter((r) => Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)))
      .map((r) => {
        const a = r.address || {};
        return {
          displayName: String(r.display_name || q),
          city: a.city || a.town || a.village || a.county || a.state_district || '',
          lat: Number(r.lat),
          lng: Number(r.lon),
        };
      });
    if (results.length > 0) searchCache.set(cacheKey, results);
    return results;
  } catch {
    return [];
  }
}

export async function findNearbyHospitals(
  center: GeoCoords,
  radiusMeters = 25000
): Promise<NearbyHospital[]> {
  const cacheKey = `${center.lat.toFixed(2)},${center.lng.toFixed(2)}:${radiusMeters}`;
  const cached = hospitalCache.get(cacheKey);
  if (cached && cached.length > 0) return cached;

  const bbox = makeBbox(center, radiusMeters);

  // Primary: Photon with no-referrer + /api/location proxy fallback
  try {
    const data = await fetchPhotonWithProxy(
      `https://photon.komoot.io/api/?q=hospital&lat=${encodeURIComponent(center.lat)}&lon=${encodeURIComponent(
        center.lng
      )}&bbox=${encodeURIComponent(bbox)}&limit=25`,
      `/api/location?action=hospitals&lat=${encodeURIComponent(center.lat)}&lng=${encodeURIComponent(
        center.lng
      )}&radius=${encodeURIComponent(radiusMeters)}`,
      7000
    );
    const list = parsePhotonFeatures(data?.features || [], center, 'hosp-ph', 20, (p, name) => {
      const osmVal = String(p.osm_value || '').toLowerCase();
      const lower = name.toLowerCase();
      return (
        osmVal === 'hospital' ||
        osmVal === 'clinic' ||
        osmVal === 'doctors' ||
        lower.includes('hospital') ||
        lower.includes('clinic') ||
        lower.includes('nursing') ||
        lower.includes('medical') ||
        lower.includes('health')
      );
    });
    if (list.length > 0) {
      hospitalCache.set(cacheKey, list);
      return list;
    }
  } catch {
    // Fall through to Nominatim
  }

  // Fallback 1: Nominatim bounded search
  const delta = Math.max(0.08, Math.min(0.32, radiusMeters / 111000));
  const viewbox = `${center.lng - delta},${center.lat + delta},${center.lng + delta},${center.lat - delta}`;
  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=25&q=hospital&bounded=1&viewbox=${encodeURIComponent(
      viewbox
    )}`;
    const rows: any[] = await fetchJsonWithTimeout(
      nominatimUrl,
      { headers: { Accept: 'application/json' } },
      6000
    );
    const list = parseNominatimPois(rows, center, 'nom', 20);
    if (list.length > 0) {
      hospitalCache.set(cacheKey, list);
      return list;
    }
  } catch {
    // Fall through to Overpass API
  }

  // Fallback 2: Overpass API
  const query = `[out:json][timeout:10];(node["amenity"~"hospital|clinic"](around:${radiusMeters},${center.lat},${center.lng});way["amenity"~"hospital|clinic"](around:${radiusMeters},${center.lat},${center.lng}););out center 35;`;
  try {
    const data = await fetchJsonWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      9000
    );
    const list = parseOverpassPois(data?.elements || [], center, 'osm', 20);
    if (list.length > 0) hospitalCache.set(cacheKey, list);
    return list;
  } catch {
    return [];
  }
}

export async function findNearbyBloodBanks(
  center: GeoCoords,
  radiusMeters = 35000
): Promise<NearbyHospital[]> {
  const cacheKey = `${center.lat.toFixed(2)},${center.lng.toFixed(2)}:${radiusMeters}`;
  const cached = bloodBankCache.get(cacheKey);
  if (cached && cached.length > 0) return cached;

  const isBloodBankFeature = (p: any, name: string) => {
    const osmVal = String(p.osm_value || '').toLowerCase();
    const osmKey = String(p.osm_key || '').toLowerCase();
    const lower = name.toLowerCase();
    return (
      osmVal === 'blood_bank' ||
      osmVal === 'blood_donation' ||
      lower.includes('blood') ||
      lower.includes('red cross') ||
      (osmKey === 'healthcare' && lower.includes('blood'))
    );
  };

  // Primary: Photon search with no-referrer + /api/location fallback (wider radius for rural areas)
  const radiiToTry = [radiusMeters, Math.max(radiusMeters, 55000)];
  for (const rad of radiiToTry) {
    try {
      const bbox = makeBbox(center, rad);
      const data = await fetchPhotonWithProxy(
        `https://photon.komoot.io/api/?q=blood+bank&lat=${encodeURIComponent(center.lat)}&lon=${encodeURIComponent(
          center.lng
        )}&bbox=${encodeURIComponent(bbox)}&limit=20`,
        `/api/location?action=blood-banks&lat=${encodeURIComponent(center.lat)}&lng=${encodeURIComponent(
          center.lng
        )}&radius=${encodeURIComponent(rad)}`,
        7000
      );
      const list = parsePhotonFeatures(data?.features || [], center, 'bb-ph', 20, isBloodBankFeature);
      if (list.length > 0) {
        bloodBankCache.set(cacheKey, list);
        return list;
      }
    } catch {
      break;
    }
  }

  // Fallback 1: Nominatim bounded search
  const delta = Math.max(0.12, Math.min(0.42, radiusMeters / 111000));
  const viewbox = `${center.lng - delta},${center.lat + delta},${center.lng + delta},${center.lat - delta}`;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=20&q=${encodeURIComponent(
      'blood bank'
    )}&bounded=1&viewbox=${encodeURIComponent(viewbox)}`;
    const rows: any[] = await fetchJsonWithTimeout(
      url,
      { headers: { Accept: 'application/json' } },
      6000
    );
    const list = parseNominatimPois(rows, center, 'bb-nom', 20);
    if (list.length > 0) {
      bloodBankCache.set(cacheKey, list);
      return list;
    }
  } catch {
    // Fall through to Overpass API
  }

  // Fallback 2: Overpass API for blood banks
  const query = `[out:json][timeout:10];(node["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});way["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});node["amenity"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng}););out center 25;`;
  try {
    const data = await fetchJsonWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      9000
    );
    const list = parseOverpassPois(data?.elements || [], center, 'bb-osm', 20);
    if (list.length > 0) {
      bloodBankCache.set(cacheKey, list);
      return list;
    }
  } catch {
    // Final fallback: nearby hospitals (most major hospitals maintain blood centres)
  }

  const hospitals = await findNearbyHospitals(center, Math.min(radiusMeters, 25000));
  if (hospitals.length > 0) {
    bloodBankCache.set(cacheKey, hospitals);
  }
  return hospitals;
}
