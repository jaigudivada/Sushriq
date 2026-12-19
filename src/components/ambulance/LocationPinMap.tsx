import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoCoords, NearbyHospital } from '../../lib/locationSearch';

interface LocationPinMapProps {
  pickupCoords: GeoCoords | null;
  destinationCoords: GeoCoords | null;
  nearbyHospitals: NearbyHospital[];
  selectedHospitalId?: string | null;
  pinMode: 'pickup' | 'destination';
  destinationLabel?: string;
  onDropPin: (mode: 'pickup' | 'destination', coords: GeoCoords) => void;
  onSelectHospital: (hospital: NearbyHospital) => void;
}

function makePinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'sushriq-map-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);border:1.5px solid #fff;">${label}</div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${color};margin-top:-1px;"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeHospitalIcon(isSelected: boolean) {
  const bg = isSelected ? '#FF5C00' : '#059669';
  const size = isSelected ? 22 : 18;
  return L.divIcon({
    className: 'sushriq-hospital-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${isSelected ? 12 : 11}px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);transform:translate(-50%,-50%);cursor:pointer;">H</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const LocationPinMap: React.FC<LocationPinMapProps> = ({
  pickupCoords,
  destinationCoords,
  nearbyHospitals,
  selectedHospitalId,
  pinMode,
  destinationLabel = 'Destination',
  onDropPin,
  onSelectHospital,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const hospitalsLayerRef = useRef<L.LayerGroup | null>(null);
  const pinModeRef = useRef(pinMode);
  const onDropPinRef = useRef(onDropPin);
  const onSelectHospitalRef = useRef(onSelectHospital);

  pinModeRef.current = pinMode;
  onDropPinRef.current = onDropPin;
  onSelectHospitalRef.current = onSelectHospital;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickupCoords
      ? [pickupCoords.lat, pickupCoords.lng]
      : destinationCoords
      ? [destinationCoords.lat, destinationCoords.lng]
      : [16.785, 80.8488]; // Andhra/Telangana default view (includes Nuzvid)

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const hospLayer = L.layerGroup().addTo(map);
    hospitalsLayerRef.current = hospLayer;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onDropPinRef.current(pinModeRef.current, {
        lat: e.latlng.lat,
        lng: e.latlng.lng,
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      pickupMarkerRef.current = null;
      destMarkerRef.current = null;
      routeLineRef.current = null;
      hospitalsLayerRef.current = null;
    };
  }, []);

  // Update Pickup Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickupCoords) {
      if (!pickupMarkerRef.current) {
        const m = L.marker([pickupCoords.lat, pickupCoords.lng], {
          icon: makePinIcon('#2563EB', 'Pickup'),
          draggable: true,
        }).addTo(map);
        m.on('dragend', () => {
          const ll = m.getLatLng();
          onDropPinRef.current('pickup', { lat: ll.lat, lng: ll.lng });
        });
        pickupMarkerRef.current = m;
      } else {
        pickupMarkerRef.current.setLatLng([pickupCoords.lat, pickupCoords.lng]);
      }
    } else if (pickupMarkerRef.current) {
      pickupMarkerRef.current.remove();
      pickupMarkerRef.current = null;
    }
  }, [pickupCoords]);

  // Update Destination Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destinationCoords) {
      if (!destMarkerRef.current) {
        const m = L.marker([destinationCoords.lat, destinationCoords.lng], {
          icon: makePinIcon('#DC2626', destinationLabel),
          draggable: true,
        }).addTo(map);
        m.on('dragend', () => {
          const ll = m.getLatLng();
          onDropPinRef.current('destination', { lat: ll.lat, lng: ll.lng });
        });
        destMarkerRef.current = m;
      } else {
        destMarkerRef.current.setLatLng([destinationCoords.lat, destinationCoords.lng]);
      }
    } else if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }
  }, [destinationCoords, destinationLabel]);

  // Fit bounds & route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    if (pickupCoords && destinationCoords) {
      routeLineRef.current = L.polyline(
        [
          [pickupCoords.lat, pickupCoords.lng],
          [destinationCoords.lat, destinationCoords.lng],
        ],
        { color: '#2563EB', weight: 2.5, dashArray: '6 6', opacity: 0.75 }
      ).addTo(map);

      const bounds = L.latLngBounds(
        [pickupCoords.lat, pickupCoords.lng],
        [destinationCoords.lat, destinationCoords.lng]
      );
      map.fitBounds(bounds.pad(0.25), { maxZoom: 14 });
    } else if (destinationCoords) {
      map.setView([destinationCoords.lat, destinationCoords.lng], Math.max(map.getZoom(), 12));
    } else if (pickupCoords) {
      map.setView([pickupCoords.lat, pickupCoords.lng], Math.max(map.getZoom(), 13));
    }
  }, [pickupCoords?.lat, pickupCoords?.lng, destinationCoords?.lat, destinationCoords?.lng]);

  // Update nearby hospital markers
  useEffect(() => {
    const layer = hospitalsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const h of nearbyHospitals) {
      const marker = L.marker([h.lat, h.lng], {
        icon: makeHospitalIcon(h.id === selectedHospitalId),
        title: `${h.name} (${h.distanceKm} km)`,
      });
      marker.bindTooltip(`${h.name} · ${h.distanceKm} km`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', () => {
        onSelectHospitalRef.current(h);
      });
      marker.addTo(layer);
    }
  }, [nearbyHospitals, selectedHospitalId]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[300px] sm:h-[340px] rounded-xl border border-[#E2E8F0] overflow-hidden z-0 relative"
      aria-label="Interactive location drop-pin map"
    />
  );
};
