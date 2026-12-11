export type BloodGroup = 'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-';

export const BLOOD_GROUPS: BloodGroup[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

export const BLOOD_BANK_CITIES: string[] = [
  'Bengaluru',
  'Chennai',
  'Hyderabad',
  'Visakhapatnam',
  'Vijayawada',
  'Mumbai',
  'Delhi',
];

export interface BloodBankCenter {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  licenseNo: string;
  operatingHours: string;
  acceptsDonations: boolean;
  donationSchedule: string;
  inventory: Record<BloodGroup, number>;
}

export interface BloodDonorProfile {
  id: string;
  userId: string;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  phone: string;
  isAvailable: boolean;
  lastDonatedDate?: string;
  updatedAt: string;
}

export interface BloodRequestRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterPhone: string;
  targetType: 'blood_bank' | 'user_donor';
  targetId: string;
  targetName: string;
  targetUserId?: string;
  donorPhone?: string;
  city: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  urgency: 'critical' | 'urgent' | 'standard';
  hospitalName: string;
  notes?: string;
  status: 'pending' | 'accepted' | 'fulfilled' | 'declined';
  createdAt: string;
}

export const INITIAL_BLOOD_BANKS: BloodBankCenter[] = [
  {
    id: 'bb-blr-1',
    name: 'Rotary TTK Blood Bank (BMST)',
    city: 'Bengaluru',
    address: 'New Thippasandra Main Rd, HAL 3rd Stage, Bengaluru 560075',
    phone: '+91 80 2528 7903',
    licenseNo: 'KA-BLR-BB-0142',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 9:00 AM – 6:30 PM',
    inventory: { 'O+': 18, 'O-': 0, 'A+': 12, 'A-': 2, 'B+': 15, 'B-': 0, 'AB+': 6, 'AB-': 0 },
  },
  {
    id: 'bb-blr-2',
    name: 'Lions Blood Bank & Component Centre',
    city: 'Bengaluru',
    address: 'Jayanagar 4th Block, Bengaluru 560011',
    phone: '+91 80 2663 5990',
    licenseNo: 'KA-BLR-BB-0088',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Mon–Sat 8:30 AM – 7:00 PM',
    inventory: { 'O+': 9, 'O-': 0, 'A+': 7, 'A-': 0, 'B+': 11, 'B-': 1, 'AB+': 4, 'AB-': 0 },
  },
  {
    id: 'bb-chn-1',
    name: 'Apollo Hospitals Central Blood Bank',
    city: 'Chennai',
    address: '21 Greams Lane, Off Greams Road, Chennai 600006',
    phone: '+91 44 2829 6611',
    licenseNo: 'TN-CHN-BB-0201',
    operatingHours: '24 x 7 Trauma & Surgical Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 8:00 AM – 8:00 PM',
    inventory: { 'O+': 22, 'O-': 4, 'A+': 14, 'A-': 0, 'B+': 16, 'B-': 0, 'AB+': 7, 'AB-': 0 },
  },
  {
    id: 'bb-hyd-1',
    name: 'NIMS & Red Cross Regional Blood Centre',
    city: 'Hyderabad',
    address: 'Panjagutta Main Road, Hyderabad 500082',
    phone: '+91 40 2348 9000',
    licenseNo: 'TS-HYD-BB-0119',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 9:00 AM – 6:00 PM',
    inventory: { 'O+': 24, 'O-': 3, 'A+': 10, 'A-': 1, 'B+': 19, 'B-': 2, 'AB+': 5, 'AB-': 0 },
  },
  {
    id: 'bb-vtz-1',
    name: 'King George Hospital & Rotary Blood Bank',
    city: 'Visakhapatnam',
    address: 'Maharanipeta, Jagadamba Junction, Visakhapatnam 530002',
    phone: '+91 891 256 4891',
    licenseNo: 'AP-VSP-BB-0054',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 9:00 AM – 5:30 PM',
    inventory: { 'O+': 14, 'O-': 0, 'A+': 8, 'A-': 0, 'B+': 12, 'B-': 0, 'AB+': 3, 'AB-': 0 },
  },
  {
    id: 'bb-vjw-1',
    name: 'Indian Red Cross Society Blood Bank',
    city: 'Vijayawada',
    address: 'Governorpet, Eluru Road, Vijayawada 520002',
    phone: '+91 866 257 6112',
    licenseNo: 'AP-NTR-BB-0031',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Mon–Sun 9:00 AM – 6:00 PM',
    inventory: { 'O+': 11, 'O-': 0, 'A+': 6, 'A-': 0, 'B+': 9, 'B-': 0, 'AB+': 2, 'AB-': 0 },
  },
  {
    id: 'bb-mum-1',
    name: 'KEM Hospital & Tata Memorial Blood Bank',
    city: 'Mumbai',
    address: 'Acharya Donde Marg, Parel, Mumbai 400012',
    phone: '+91 22 2410 7000',
    licenseNo: 'MH-MUM-BB-0310',
    operatingHours: '24 x 7 Emergency Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 8:30 AM – 7:30 PM',
    inventory: { 'O+': 28, 'O-': 5, 'A+': 17, 'A-': 3, 'B+': 21, 'B-': 2, 'AB+': 8, 'AB-': 1 },
  },
  {
    id: 'bb-del-1',
    name: 'AIIMS Main Blood Bank & Component Centre',
    city: 'Delhi',
    address: 'Ansari Nagar East, New Delhi 110029',
    phone: '+91 11 2659 3726',
    licenseNo: 'DL-NDL-BB-0009',
    operatingHours: '24 x 7 Trauma & ICU Issue',
    acceptsDonations: true,
    donationSchedule: 'Daily 9:00 AM – 6:00 PM',
    inventory: { 'O+': 32, 'O-': 6, 'A+': 20, 'A-': 4, 'B+': 25, 'B-': 3, 'AB+': 9, 'AB-': 2 },
  },
];

export const SEED_BLOOD_DONORS: BloodDonorProfile[] = [
  {
    id: 'donor-arjun',
    userId: 'pat-arjun-donor',
    name: 'Arjun Narayanan',
    bloodGroup: 'O-',
    city: 'Bengaluru',
    phone: '+91 98450 22114',
    isAvailable: true,
    lastDonatedDate: '2026-06-12',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'donor-kavya',
    userId: 'pat-kavya-donor',
    name: 'Kavya Reddy',
    bloodGroup: 'AB-',
    city: 'Bengaluru',
    phone: '+91 99001 44320',
    isAvailable: true,
    lastDonatedDate: '2026-07-08',
    updatedAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'donor-suresh',
    userId: 'pat-suresh-donor',
    name: 'Suresh Babu',
    bloodGroup: 'O-',
    city: 'Visakhapatnam',
    phone: '+91 98481 77612',
    isAvailable: true,
    lastDonatedDate: '2026-08-19',
    updatedAt: '2026-12-03T10:00:00.000Z',
  },
  {
    id: 'donor-meena',
    userId: 'pat-meena-donor',
    name: 'Meenakshi Iyer',
    bloodGroup: 'B-',
    city: 'Chennai',
    phone: '+91 98401 33490',
    isAvailable: true,
    lastDonatedDate: '2026-05-24',
    updatedAt: '2026-12-04T10:00:00.000Z',
  },
  {
    id: 'donor-rohan',
    userId: 'pat-rohan-donor',
    name: 'Rohan Kulkarni',
    bloodGroup: 'AB-',
    city: 'Hyderabad',
    phone: '+91 98490 66512',
    isAvailable: true,
    lastDonatedDate: '2026-07-15',
    updatedAt: '2026-12-05T10:00:00.000Z',
  },
  {
    id: 'donor-divya',
    userId: 'pat-divya-donor',
    name: 'Divya Sharma',
    bloodGroup: 'A-',
    city: 'Vijayawada',
    phone: '+91 98482 11904',
    isAvailable: true,
    lastDonatedDate: '2026-06-30',
    updatedAt: '2026-12-06T10:00:00.000Z',
  },
];
