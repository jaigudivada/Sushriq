export interface CityLocationMeta {
  name: string;
  code: string;
  lat: number;
  lng: number;
  hospitals: string[];
}

export const AMBULANCE_CITIES: CityLocationMeta[] = [
  {
    name: 'Rajahmundry (RJY)',
    code: 'RJY',
    lat: 17.0005,
    lng: 81.804,
    hospitals: [
      'KIMS Saveera / Bollineni Hospital, Rajahmundry',
      'Delta Hospitals, Danavaipeta, Rajahmundry',
      'Government General Hospital (GGH), Rajahmundry',
      'GSL Medical College & General Hospital, Rajanagaram',
    ],
  },
  {
    name: 'Chennai',
    code: 'MAA',
    lat: 13.0827,
    lng: 80.2707,
    hospitals: [
      'Apollo Hospitals, Greams Road, Chennai',
      'MIOT International, Manapakkam, Chennai',
      'Fortis Malar Hospital, Adyar, Chennai',
      'SIMS Hospital, Vadapalani, Chennai',
    ],
  },
  {
    name: 'Hyderabad',
    code: 'HYD',
    lat: 17.385,
    lng: 78.4867,
    hospitals: [
      'AIG Hospitals, Gachibowli, Hyderabad',
      'NIMS (Nizam’s Institute of Medical Sciences), Panjagutta',
      'Yashoda Hospitals, Somajiguda, Hyderabad',
      'Apollo Health City, Jubilee Hills, Hyderabad',
    ],
  },
  {
    name: 'Vijayawada',
    code: 'VGA',
    lat: 16.5062,
    lng: 80.648,
    hospitals: [
      'Manipal Hospital, Tadepalli, Vijayawada',
      'Ramesh Hospitals, Ring Road, Vijayawada',
      'Kamineni Hospitals, Poranki, Vijayawada',
    ],
  },
  {
    name: 'Visakhapatnam',
    code: 'VTZ',
    lat: 17.6868,
    lng: 83.2185,
    hospitals: [
      'Apollo Hospitals, Health City, Visakhapatnam',
      'KIMS ICON Hospital, Sheela Nagar, Visakhapatnam',
      'King George Hospital (KGH), Visakhapatnam',
    ],
  },
  {
    name: 'Bengaluru',
    code: 'BLR',
    lat: 12.9716,
    lng: 77.5946,
    hospitals: [
      'Manipal Hospital, Old Airport Road, Bengaluru',
      'Narayana Health City, Bommasandra, Bengaluru',
      'Apollo Hospital, Bannerghatta Road, Bengaluru',
    ],
  },
  {
    name: 'Mumbai',
    code: 'BOM',
    lat: 19.076,
    lng: 72.8777,
    hospitals: [
      'Kokilaben Dhirubhai Ambani Hospital, Mumbai',
      'KEM Hospital, Parel, Mumbai',
      'Lilavati Hospital, Bandra, Mumbai',
    ],
  },
  {
    name: 'Delhi',
    code: 'DEL',
    lat: 28.6139,
    lng: 77.209,
    hospitals: [
      'AIIMS New Delhi, Ansari Nagar',
      'Indraprastha Apollo Hospital, Sarita Vihar',
      'Max Super Speciality Hospital, Saket',
    ],
  },
];

export interface AmbulanceUnit {
  id: string;
  providerUserId?: string;
  operatorType: 'hospital' | 'private';
  name: string;
  operatorName: string;
  baseCity: string;
  vehicleType: 'BLS (Basic Life Support)' | 'ALS (Advanced Life Support)' | 'Cardiac ICU & Ventilator';
  supportsInterCity: boolean;
  maxRangeKm: number | null;
  etaMinutes: number;
  baseFare: number;
  perKmRate: number;
  phone: string;
  equipment: string[];
  available: boolean;
}

export interface AmbulanceBookingRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterPhone: string;
  operatorType: 'hospital' | 'private';
  ambulanceId: string;
  ambulanceName: string;
  operatorName: string;
  vehicleType: string;
  pickupCity: string;
  pickupAddress: string;
  destinationCity: string;
  destinationHospital: string;
  isInterCity: boolean;
  estimatedKm: number;
  estimatedFare: number;
  patientCondition: string;
  status: 'dispatched' | 'en_route' | 'completed' | 'cancelled';
  createdAt: string;
}

export function calculateApproxDistanceKm(cityAName: string, cityBName: string): number {
  if (cityAName === cityBName) return 8;
  const a = AMBULANCE_CITIES.find((c) => c.name === cityAName);
  const b = AMBULANCE_CITIES.find((c) => c.name === cityBName);
  if (!a || !b) return 250;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const straightKm = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  // Multiply by ~1.22 road-route factor for realistic highway distance
  return Math.max(15, Math.round(straightKm * 1.22));
}

export function findNearestCity(lat: number, lng: number): string {
  let best = AMBULANCE_CITIES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const c of AMBULANCE_CITIES) {
    const d = Math.hypot(c.lat - lat, c.lng - lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best.name;
}

export const AMBULANCE_FLEET: AmbulanceUnit[] = [
  // Rajahmundry (RJY) — Hospital Ambulances (Local only) + Private Inter-City Fleet
  {
    id: 'amb-rjy-hosp-1',
    operatorType: 'hospital',
    name: 'GGH Rajahmundry Trauma Unit 02',
    operatorName: 'Government General Hospital, Rajahmundry',
    baseCity: 'Rajahmundry (RJY)',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 40,
    etaMinutes: 12,
    baseFare: 600,
    perKmRate: 20,
    phone: '+91 883 247 3108',
    equipment: ['Oxygen Cylinder', 'AED', 'Multipara Monitor'],
    available: true,
  },
  {
    id: 'amb-rjy-hosp-2',
    operatorType: 'hospital',
    name: 'KIMS Bollineni Hospital Local Shuttle',
    operatorName: 'KIMS Bollineni Hospital, Rajahmundry',
    baseCity: 'Rajahmundry (RJY)',
    vehicleType: 'BLS (Basic Life Support)',
    supportsInterCity: false,
    maxRangeKm: 35,
    etaMinutes: 15,
    baseFare: 800,
    perKmRate: 25,
    phone: '+91 883 242 5000',
    equipment: ['Oxygen', 'Wheelchair & Scoop Stretcher'],
    available: true,
  },
  {
    id: 'amb-rjy-priv-1',
    operatorType: 'private',
    name: 'Godavari Critical Care Express (ICU)',
    operatorName: 'Godavari Private EMS Network',
    baseCity: 'Rajahmundry (RJY)',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 18,
    baseFare: 2500,
    perKmRate: 38,
    phone: '+91 98481 90108',
    equipment: ['Transport Ventilator', 'Syringe Pumps', 'Defibrillator', 'ICU Nurse + EMT'],
    available: true,
  },
  {
    id: 'amb-rjy-priv-2',
    operatorType: 'private',
    name: 'Sri Sai Inter-City ALS Ambulance',
    operatorName: 'Sri Sai Private Ambulance Services',
    baseCity: 'Rajahmundry (RJY)',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 20,
    baseFare: 1800,
    perKmRate: 30,
    phone: '+91 98492 55108',
    equipment: ['Dual Oxygen Cylinders', 'Suction', 'Cardiac Monitor', '2 Drivers (Long Route)'],
    available: true,
  },

  // Vijayawada
  {
    id: 'amb-vga-hosp-1',
    operatorType: 'hospital',
    name: 'Ramesh Hospitals City EMS',
    operatorName: 'Ramesh Hospitals, Vijayawada',
    baseCity: 'Vijayawada',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 40,
    etaMinutes: 11,
    baseFare: 900,
    perKmRate: 25,
    phone: '+91 866 247 2000',
    equipment: ['Oxygen', 'ECG Monitor', 'Paramedic'],
    available: true,
  },
  {
    id: 'amb-vga-priv-1',
    operatorType: 'private',
    name: 'Krishna Corridor ICU Transfer Fleet',
    operatorName: 'Amaravati Private MedEvac',
    baseCity: 'Vijayawada',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 16,
    baseFare: 2200,
    perKmRate: 36,
    phone: '+91 98480 31108',
    equipment: ['ICU Ventilator', 'Infusion Pumps', 'Dual Oxygen', 'Critical Care Doctor option'],
    available: true,
  },

  // Visakhapatnam
  {
    id: 'amb-vtz-hosp-1',
    operatorType: 'hospital',
    name: 'KGH Visakhapatnam Local Ambulance',
    operatorName: 'King George Hospital',
    baseCity: 'Visakhapatnam',
    vehicleType: 'BLS (Basic Life Support)',
    supportsInterCity: false,
    maxRangeKm: 45,
    etaMinutes: 14,
    baseFare: 600,
    perKmRate: 20,
    phone: '+91 891 256 4891',
    equipment: ['Oxygen', 'First Aid'],
    available: true,
  },
  {
    id: 'amb-vtz-priv-1',
    operatorType: 'private',
    name: 'Coastal Care Highway ICU Ambulance',
    operatorName: 'Vizag Private EMS',
    baseCity: 'Visakhapatnam',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 19,
    baseFare: 2400,
    perKmRate: 38,
    phone: '+91 98495 11108',
    equipment: ['Ventilator', 'Multipara Monitor', 'Defibrillator', 'Dual Driver'],
    available: true,
  },

  // Hyderabad
  {
    id: 'amb-hyd-hosp-1',
    operatorType: 'hospital',
    name: 'Apollo Hyderabad Rapid Response',
    operatorName: 'Apollo Health City, Hyderabad',
    baseCity: 'Hyderabad',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 45,
    etaMinutes: 10,
    baseFare: 1200,
    perKmRate: 30,
    phone: '+91 40 2360 7777',
    equipment: ['AED', 'Oxygen', 'Telemetry'],
    available: true,
  },
  {
    id: 'amb-hyd-priv-1',
    operatorType: 'private',
    name: 'Deccan Interstate ICU & Ventilator Fleet',
    operatorName: 'Deccan Private Ambulance Network',
    baseCity: 'Hyderabad',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 15,
    baseFare: 2500,
    perKmRate: 40,
    phone: '+91 98490 88108',
    equipment: ['Ventilator', 'Biphasic AED', 'Syringe Pumps', 'Inter-state Permit'],
    available: true,
  },

  // Chennai
  {
    id: 'amb-chn-hosp-1',
    operatorType: 'hospital',
    name: 'Apollo Greams Road Local EMS',
    operatorName: 'Apollo Hospitals, Chennai',
    baseCity: 'Chennai',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 40,
    etaMinutes: 12,
    baseFare: 1200,
    perKmRate: 30,
    phone: '+91 44 2829 3333',
    equipment: ['Oxygen', 'ECG', 'Paramedic'],
    available: true,
  },
  {
    id: 'amb-chn-priv-1',
    operatorType: 'private',
    name: 'Coromandel Long-Haul ICU Ambulance',
    operatorName: 'Madras Critical Transport Pvt Ltd',
    baseCity: 'Chennai',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 17,
    baseFare: 2500,
    perKmRate: 40,
    phone: '+91 98400 77108',
    equipment: ['Transport Ventilator', 'AC ICU Cabin', 'Oxygen Bank', 'Inter-state Permit'],
    available: true,
  },

  // Bengaluru
  {
    id: 'amb-blr-hosp-1',
    operatorType: 'hospital',
    name: 'Manipal Bengaluru Hospital Unit',
    operatorName: 'Manipal Hospital, Bengaluru',
    baseCity: 'Bengaluru',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 40,
    etaMinutes: 14,
    baseFare: 1200,
    perKmRate: 30,
    phone: '+91 80 2502 4444',
    equipment: ['AED', 'Oxygen', 'Multipara Monitor'],
    available: true,
  },
  {
    id: 'amb-blr-priv-1',
    operatorType: 'private',
    name: 'South India Highway Critical Care EMS',
    operatorName: 'StanPlus / Private Inter-City EMS',
    baseCity: 'Bengaluru',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 16,
    baseFare: 2600,
    perKmRate: 42,
    phone: '+91 98450 99108',
    equipment: ['ICU Ventilator', 'Defibrillator', 'Nurse + EMT', 'Inter-state Permit'],
    available: true,
  },

  // Mumbai
  {
    id: 'amb-mum-hosp-1',
    operatorType: 'hospital',
    name: 'KEM Hospital Mumbai Trauma Ambulance',
    operatorName: 'KEM Hospital, Mumbai',
    baseCity: 'Mumbai',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 45,
    etaMinutes: 15,
    baseFare: 1000,
    perKmRate: 28,
    phone: '+91 22 2410 7000',
    equipment: ['Oxygen', 'AED'],
    available: true,
  },
  {
    id: 'amb-mum-priv-1',
    operatorType: 'private',
    name: 'Western Express ICU Transfer Unit',
    operatorName: 'Sahyadri Private Critical EMS',
    baseCity: 'Mumbai',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 18,
    baseFare: 2800,
    perKmRate: 44,
    phone: '+91 98201 66108',
    equipment: ['Ventilator', 'Infusion Pumps', 'Dual Driver'],
    available: true,
  },

  // Delhi
  {
    id: 'amb-del-hosp-1',
    operatorType: 'hospital',
    name: 'AIIMS Trauma Centre Local Unit',
    operatorName: 'AIIMS New Delhi',
    baseCity: 'Delhi',
    vehicleType: 'ALS (Advanced Life Support)',
    supportsInterCity: false,
    maxRangeKm: 45,
    etaMinutes: 13,
    baseFare: 800,
    perKmRate: 25,
    phone: '+91 11 2658 8500',
    equipment: ['Oxygen', 'Trauma Kit', 'Paramedic'],
    available: true,
  },
  {
    id: 'amb-del-priv-1',
    operatorType: 'private',
    name: 'NCR Interstate Cardiac Care EMS',
    operatorName: 'MedCab Private Inter-City Network',
    baseCity: 'Delhi',
    vehicleType: 'Cardiac ICU & Ventilator',
    supportsInterCity: true,
    maxRangeKm: null,
    etaMinutes: 17,
    baseFare: 2500,
    perKmRate: 40,
    phone: '+91 98110 44108',
    equipment: ['Ventilator', 'Defibrillator', 'ICU Nurse', 'National Highway Permit'],
    available: true,
  },
];
