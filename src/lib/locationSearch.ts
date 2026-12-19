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

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ displayName: string; city: string }> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Reverse geocode failed (${res.status})`);
  }
  const data: any = await res.json();
  const a = data?.address || {};
  const city = a.city || a.town || a.village || a.county || a.state_district || '';
  const displayName =
    (data?.display_name && String(data.display_name)) ||
    [a.house_number, a.road, a.neighbourhood || a.suburb || a.locality, city, a.state, a.postcode]
      .filter(Boolean)
      .join(', ');
  return { displayName, city };
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&addressdetails=1&q=${encodeURIComponent(
    q
  )}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const rows: any[] = await res.json().catch(() => []);
  return rows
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
}

export async function findNearbyHospitals(
  center: GeoCoords,
  radiusMeters = 20000
): Promise<NearbyHospital[]> {
  // Primary: Nominatim bounded search (fast, reliable, clean names & addresses)
  const delta = Math.max(0.08, Math.min(0.28, radiusMeters / 111000));
  const viewbox = `${center.lng - delta},${center.lat + delta},${center.lng + delta},${center.lat - delta}`;
  const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=25&q=hospital&bounded=1&viewbox=${encodeURIComponent(
    viewbox
  )}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(nominatimUrl, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const rows: any[] = await res.json().catch(() => []);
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
          id: `nom-${r.place_id}`,
          name: rawName,
          address: String(r.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`),
          lat,
          lng,
          distanceKm: haversineKm(center, { lat, lng }),
        });
      }

      if (list.length > 0) {
        return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 20);
      }
    }
  } catch {
    // Fallback to Overpass API below
  }

  // Fallback: OpenStreetMap Overpass API
  const query = `[out:json][timeout:12];(node["amenity"~"hospital|clinic"](around:${radiusMeters},${center.lat},${center.lng});way["amenity"~"hospital|clinic"](around:${radiusMeters},${center.lat},${center.lng}););out center 35;`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return [];
    const data: any = await res.json();
    const elements: any[] = data?.elements || [];
    const seen = new Set<string>();
    const list: NearbyHospital[] = [];

    for (const el of elements) {
      const lat = Number(el.lat ?? el.center?.lat);
      const lng = Number(el.lon ?? el.center?.lon);
      const tags = el.tags || {};
      const name = (tags.name || tags['name:en'] || '').trim();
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
        id: `osm-${el.type}-${el.id}`,
        name,
        address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        lat,
        lng,
        distanceKm: haversineKm(center, { lat, lng }),
        phone: tags.phone || tags['contact:phone'] || undefined,
      });
    }

    return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 20);
  } catch {
    return [];
  }
}

export async function findNearbyBloodBanks(
  center: GeoCoords,
  radiusMeters = 25000
): Promise<NearbyHospital[]> {
  const delta = Math.max(0.1, Math.min(0.32, radiusMeters / 111000));
  const viewbox = `${center.lng - delta},${center.lat + delta},${center.lng + delta},${center.lat - delta}`;

  const runNominatimQuery = async (q: string): Promise<NearbyHospital[]> => {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=20&q=${encodeURIComponent(
      q
    )}&bounded=1&viewbox=${encodeURIComponent(viewbox)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const rows: any[] = await res.json().catch(() => []);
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
          id: `bb-nom-${r.place_id}`,
          name: rawName,
          address: String(r.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`),
          lat,
          lng,
          distanceKm: haversineKm(center, { lat, lng }),
        });
      }
      return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 20);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const bloodBanks = await runNominatimQuery('blood bank');
    if (bloodBanks.length > 0) return bloodBanks;
  } catch {
    // Fall through to Overpass / hospital fallback
  }

  // Fallback: Overpass API for blood banks
  const query = `[out:json][timeout:12];(node["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});way["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});node["amenity"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng}););out center 25;`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data: any = await res.json();
      const elements: any[] = data?.elements || [];
      const seen = new Set<string>();
      const list: NearbyHospital[] = [];
      for (const el of elements) {
        const lat = Number(el.lat ?? el.center?.lat);
        const lng = Number(el.lon ?? el.center?.lon);
        const tags = el.tags || {};
        const name = (tags.name || tags['name:en'] || '').trim();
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
          id: `bb-osm-${el.type}-${el.id}`,
          name,
          address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          lat,
          lng,
          distanceKm: haversineKm(center, { lat, lng }),
          phone: tags.phone || tags['contact:phone'] || undefined,
        });
      }
      if (list.length > 0) {
        return list.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 20);
      }
    }
  } catch {
    // Final fallback: nearby hospitals (most major hospitals maintain blood centres)
  }

  return findNearbyHospitals(center, radiusMeters);
}
