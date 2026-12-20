import { PROCEDURE_PRICING_DATABASE, MEDICINE_PRICE_DATABASE } from './healthcareSolutionsData';

// Types
export interface LocalUser {
  id: string;
  role: 'patient' | 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'ambulance_provider' | 'admin';
  name: string;
  email?: string | null;
  phone?: string | null;
  password?: string;
  hospitalId?: string | null;
  city?: string | null;
  status: 'active' | 'inactive';
  mustChangePassword?: boolean;
}

export interface LocalPatient {
  id: string;
  userId: string;
  name: string;
  phone: string;
  universalHealthId: string;
  opNumber: string;
  age: number;
  gender: string;
  bloodGroup: string;
  allergies: Array<{ allergen: string; severity: string; reaction: string; identifiedAt?: string }>;
  chronicConditions: string[];
  implantedDevices: string[];
  emergencyContact: {
    name: string;
    phone: string;
    relation: string;
  };
}

export interface LocalDoctor {
  id: string;
  userId: string;
  name: string;
  email: string;
  specialty: string;
  qualifications: string;
  hospitalAffiliation: string;
  hospitalId: string;
  city: string;
  yearsExp: number;
  consultFee: number;
  teleEnabled: boolean;
  isAvailable: boolean;
  isOnline: boolean;
  bio: string;
}

export interface LocalQueueEntry {
  id: string;
  opNumber: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName?: string;
  hospitalId: string;
  hospitalName?: string;
  status: 'waiting' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'Normal' | 'High' | 'Emergency';
  vitals?: {
    bp?: string;
    pulse?: number;
    spo2?: number;
    temp?: number;
    weight?: number;
    complaint?: string;
  };
  registeredAt: string;
  checkedInAt?: string;
}

export interface LocalRecord {
  id: string;
  patientId: string;
  type: string;
  title: string;
  hospitalName: string;
  doctorName: string;
  vitals?: Record<string, any>;
  fileUrl?: string | null;
  filePath?: string | null;
  fileName?: string | null;
  createdAt: string;
}

export interface LocalPrescription {
  id: string;
  consultationId?: string;
  patientId: string;
  doctorId: string;
  rxNumber: string;
  diagnosis: string;
  medications: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string;
  }>;
  advice?: string;
  followUpDate?: string;
  createdAt: string;
}

export interface LocalHospital {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  contactNumber: string;
  email: string;
  status: 'active' | 'inactive';
  departments: string[];
}

// Default initial datasets
const DEFAULT_HOSPITALS: LocalHospital[] = [
  {
    id: 'hosp-apollo',
    name: 'Apollo Health City',
    code: 'APO-HYD-01',
    city: 'Hyderabad',
    address: 'Road No 72, Jubilee Hills, Hyderabad',
    contactNumber: '+91 40 2360 7777',
    email: 'info@apollo.demo',
    status: 'active',
    departments: ['Cardiology', 'Pediatrics', 'General Surgery', 'Orthopedics', 'Emergency Care'],
  },
  {
    id: 'hosp-fortis',
    name: 'Fortis Healthcare',
    code: 'FOR-BLR-02',
    city: 'Bengaluru',
    address: 'Bannerghatta Road, Opposite IIMB, Bengaluru',
    contactNumber: '+91 80 6621 4444',
    email: 'info@fortis.demo',
    status: 'active',
    departments: ['Medical Oncology', 'Rheumatology', 'Cardiology', 'Emergency Care'],
  },
];

const DEFAULT_USERS: LocalUser[] = [
  {
    id: 'admin-main',
    role: 'main_admin',
    name: 'Super Main Admin',
    email: 'admin@sushriq.demo',
    password: 'Sushriq#Admin2026!',
    status: 'active',
  },
  {
    id: 'admin-jai',
    role: 'main_admin',
    name: 'Jai Manikanta (Admin)',
    email: 'gudivadajaimanikanta@gmail.com',
    password: 'Sushriq#Admin2026!',
    status: 'active',
  },
  {
    id: 'admin-apollo',
    role: 'hospital_admin',
    name: 'Apollo Hospital Admin',
    email: 'admin@apollo.demo',
    password: 'Sushriq#Apollo2026!',
    hospitalId: 'hosp-apollo',
    status: 'active',
  },
  {
    id: 'admin-fortis',
    role: 'hospital_admin',
    name: 'Fortis Hospital Admin',
    email: 'admin@fortis.demo',
    password: 'Sushriq#Fortis2026!',
    hospitalId: 'hosp-fortis',
    status: 'active',
  },
  {
    id: 'doc-vikram',
    role: 'doctor',
    name: 'Dr. Vikramaditya Reddy',
    email: 'dr.vikram@apollo.demo',
    password: 'Doctor#Vikram2026!',
    hospitalId: 'hosp-apollo',
    status: 'active',
  },
  {
    id: 'doc-shalini',
    role: 'doctor',
    name: 'Dr. Shalini Kulkarni',
    email: 'dr.shalini@apollo.demo',
    password: 'Doctor#Shalini2026!',
    hospitalId: 'hosp-apollo',
    status: 'active',
  },
  {
    id: 'doc-aniruddha',
    role: 'doctor',
    name: 'Dr. Aniruddha Sengupta',
    email: 'dr.aniruddha@fortis.demo',
    password: 'Doctor#Aniruddha2026!',
    hospitalId: 'hosp-fortis',
    status: 'active',
  },
  {
    id: 'doc-meera',
    role: 'doctor',
    name: 'Dr. Meera Nambiar',
    email: 'dr.meera@fortis.demo',
    password: 'Doctor#Meera2026!',
    hospitalId: 'hosp-fortis',
    status: 'active',
  },
  {
    id: 'rec-priya',
    role: 'receptionist',
    name: 'Priya Verma',
    email: 'reception@apollo.demo',
    password: 'Reception#Priya2026!',
    hospitalId: 'hosp-apollo',
    status: 'active',
  },
  {
    id: 'rec-kavita',
    role: 'receptionist',
    name: 'Kavita Sharma',
    email: 'reception@fortis.demo',
    password: 'Reception#Kavita2026!',
    hospitalId: 'hosp-fortis',
    status: 'active',
  },
  {
    id: 'pat-rahul',
    role: 'patient',
    name: 'Rahul Mehra',
    email: 'rahul.mehra@demo.in',
    phone: '+91 98765 43210',
    status: 'active',
  },
  {
    id: 'amb-godavari',
    role: 'ambulance_provider',
    name: 'Godavari Private EMS Network',
    email: 'godavari.ems@sushriq.demo',
    phone: '+91 98481 90108',
    password: 'Ambulance#Godavari2026!',
    city: 'Rajahmundry (RJY)',
    status: 'active',
  },
];

const DEFAULT_DOCTORS: LocalDoctor[] = [
  {
    id: 'doc-vikram-meta',
    userId: 'doc-vikram',
    name: 'Dr. Vikramaditya Reddy',
    email: 'dr.vikram@apollo.demo',
    specialty: 'Interventional Cardiology',
    qualifications: 'DM (Cardiology), MD, FACC',
    hospitalAffiliation: 'Apollo Health City',
    hospitalId: 'hosp-apollo',
    city: 'Hyderabad',
    yearsExp: 18,
    consultFee: 950,
    teleEnabled: true,
    isAvailable: true,
    isOnline: true,
    bio: 'Senior Interventional Cardiologist specializing in complex coronary angioplasty, heart failure, and structural cardiology.',
  },
  {
    id: 'doc-shalini-meta',
    userId: 'doc-shalini',
    name: 'Dr. Shalini Kulkarni',
    email: 'dr.shalini@apollo.demo',
    specialty: 'Pediatric Neurology',
    qualifications: 'DM (Neurology), MD (Pediatrics), AIIMS',
    hospitalAffiliation: 'Apollo Health City',
    hospitalId: 'hosp-apollo',
    city: 'Bengaluru',
    yearsExp: 15,
    consultFee: 1100,
    teleEnabled: true,
    isAvailable: true,
    isOnline: true,
    bio: 'Pediatric Neurologist with extensive expertise in pediatric epilepsy, neurodevelopmental conditions, and neonatal neurocritical care.',
  },
  {
    id: 'doc-aniruddha-meta',
    userId: 'doc-aniruddha',
    name: 'Dr. Aniruddha Sengupta',
    email: 'dr.aniruddha@fortis.demo',
    specialty: 'Medical Oncology',
    qualifications: 'DM (Medical Oncology), Tata Memorial',
    hospitalAffiliation: 'Fortis Healthcare',
    hospitalId: 'hosp-fortis',
    city: 'Mumbai',
    yearsExp: 20,
    consultFee: 1200,
    teleEnabled: true,
    isAvailable: true,
    isOnline: true,
    bio: 'Chief Medical Oncologist leading targeted chemotherapy, precision oncology, and immunotherapy management.',
  },
  {
    id: 'doc-meera-meta',
    userId: 'doc-meera',
    name: 'Dr. Meera Nambiar',
    email: 'dr.meera@fortis.demo',
    specialty: 'Rheumatology & Autoimmune',
    qualifications: 'DNB (Rheumatology), MD, FRCP',
    hospitalAffiliation: 'Fortis Healthcare',
    hospitalId: 'hosp-fortis',
    city: 'Delhi-NCR',
    yearsExp: 14,
    consultFee: 900,
    teleEnabled: true,
    isAvailable: true,
    isOnline: false,
    bio: 'Consultant Rheumatologist focusing on rheumatoid arthritis, systemic lupus erythematosus, and biological therapies.',
  },
];

const DEFAULT_PATIENTS: LocalPatient[] = [
  {
    id: 'pat-rahul',
    userId: 'pat-rahul',
    name: 'Rahul Mehra',
    phone: '+91 98765 43210',
    universalHealthId: 'ABHA-2026-9021-4412',
    opNumber: 'OP-2026-9021',
    age: 34,
    gender: 'Male',
    bloodGroup: 'O+',
    allergies: [
      { allergen: 'Penicillin', severity: 'CRITICAL', reaction: 'Anaphylactic shock & bronchospasm', identifiedAt: 'Apollo Health City' },
      { allergen: 'Ciprofloxacin', severity: 'HIGH', reaction: 'Severe skin rash & urticaria', identifiedAt: 'Narayana Health' },
    ],
    chronicConditions: ['Essential Hypertension', 'Mild Dyslipidemia'],
    implantedDevices: ['Coronary Stent (DES) — LAD Artery (2024)'],
    emergencyContact: {
      name: 'Anjali Mehra',
      phone: '+91 98765 12345',
      relation: 'Spouse',
    },
  },
  {
    id: 'pat-sita',
    userId: 'pat-sita',
    name: 'Sita Devi',
    phone: '+91 98111 22334',
    universalHealthId: 'ABHA-2026-8841-2190',
    opNumber: 'OP-2026-8841',
    age: 58,
    gender: 'Female',
    bloodGroup: 'B+',
    allergies: [
      { allergen: 'NSAIDs (Diclofenac)', severity: 'HIGH', reaction: 'Severe gastritis & acute bronchospasm', identifiedAt: 'AIIMS' },
    ],
    chronicConditions: ['Type 2 Diabetes Mellitus', 'Stage 2 Hypertension'],
    implantedDevices: [],
    emergencyContact: {
      name: 'Ramesh Kumar',
      phone: '+91 98111 99887',
      relation: 'Son',
    },
  },
];

const DEFAULT_QUEUE: LocalQueueEntry[] = [
  {
    id: 'queue-rahul-01',
    opNumber: 'OP-2026-9021',
    patientId: 'pat-rahul',
    patientName: 'Rahul Mehra',
    doctorId: 'doc-vikram',
    doctorName: 'Dr. Vikramaditya Reddy',
    hospitalId: 'hosp-apollo',
    hospitalName: 'Apollo Health City',
    status: 'waiting',
    priority: 'Normal',
    vitals: {
      bp: '138/88 mmHg',
      pulse: 78,
      spo2: 98,
      temp: 98.4,
      weight: 72,
      complaint: 'Follow-up for post-stent cardiac evaluation and medication review',
    },
    registeredAt: new Date(Date.now() - 35 * 60000).toISOString(),
    checkedInAt: new Date(Date.now() - 30 * 60000).toISOString(),
  },
  {
    id: 'queue-sita-02',
    opNumber: 'OP-2026-8841',
    patientId: 'pat-sita',
    patientName: 'Sita Devi',
    doctorId: 'doc-vikram',
    doctorName: 'Dr. Vikramaditya Reddy',
    hospitalId: 'hosp-apollo',
    hospitalName: 'Apollo Health City',
    status: 'waiting',
    priority: 'High',
    vitals: {
      bp: '150/95 mmHg',
      pulse: 92,
      spo2: 96,
      temp: 99.1,
      weight: 64,
      complaint: 'Recurrent exertional chest tightness and shortness of breath',
    },
    registeredAt: new Date(Date.now() - 20 * 60000).toISOString(),
    checkedInAt: new Date(Date.now() - 18 * 60000).toISOString(),
  },
];

const DEFAULT_RECORDS: LocalRecord[] = [
  {
    id: 'rec-01',
    patientId: 'pat-rahul',
    type: 'Cardiology Discharge Summary',
    title: 'LAD Angioplasty & Drug-Eluting Stent (DES)',
    hospitalName: 'Apollo Health City',
    doctorName: 'Dr. Vikramaditya Reddy',
    vitals: { bp: '130/84 mmHg', pulse: 76, spo2: 99 },
    createdAt: '2025-11-14T10:30:00Z',
  },
  {
    id: 'rec-02',
    patientId: 'pat-rahul',
    type: 'Laboratory Panel',
    title: 'Comprehensive Lipid Profile & Glycated Hemoglobin (HbA1c)',
    hospitalName: 'Apollo Diagnostics',
    doctorName: 'Dr. Vikramaditya Reddy',
    vitals: { totalCholesterol: '198 mg/dL', ldl: '112 mg/dL', hba1c: '5.8%' },
    createdAt: '2026-02-10T14:15:00Z',
  },
];

const DEFAULT_PRESCRIPTIONS: LocalPrescription[] = [
  {
    id: 'rx-01',
    patientId: 'pat-rahul',
    doctorId: 'doc-vikram',
    rxNumber: 'RX-2026-0492',
    diagnosis: 'Coronary Artery Disease (Post-PCI), Essential Hypertension',
    medications: [
      { name: 'Atorvastatin', dosage: '20mg', frequency: 'Once daily (at bedtime)', duration: '90 days' },
      { name: 'Telmisartan', dosage: '40mg', frequency: 'Once daily (morning)', duration: '90 days' },
      { name: 'Aspirin (Ecosprin)', dosage: '75mg', frequency: 'Once daily (after food)', duration: '90 days' },
    ],
    advice: 'Strict low-sodium diet, moderate daily walking 30 mins. Review in 3 months.',
    createdAt: '2026-02-10T11:00:00Z',
  },
];

// Local Storage Helper
class LocalStorageDatabase {
  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  private getItem<T>(key: string, fallback: T): T {
    if (!this.isBrowser()) return fallback;
    try {
      const item = window.localStorage.getItem(`sushriq_${key}`);
      return item ? JSON.parse(item) : fallback;
    } catch {
      return fallback;
    }
  }

  private setItem<T>(key: string, value: T): void {
    if (!this.isBrowser()) return;
    try {
      window.localStorage.setItem(`sushriq_${key}`, JSON.stringify(value));
    } catch (e) {
      console.warn('LocalStorage write failed:', e);
    }
  }

  public init() {
    if (!this.isBrowser()) return;
    if (!window.localStorage.getItem('sushriq_v2_initialized')) {
      this.setItem('hospitals', DEFAULT_HOSPITALS);
      this.setItem('users', DEFAULT_USERS);
      this.setItem('doctors', DEFAULT_DOCTORS);
      this.setItem('patients', DEFAULT_PATIENTS);
      this.setItem('queue', DEFAULT_QUEUE);
      this.setItem('records', DEFAULT_RECORDS);
      this.setItem('prescriptions', DEFAULT_PRESCRIPTIONS);
      this.setItem('consultations', []);
      this.setItem('messages', []);
      this.setItem('reset_codes', {});
      window.localStorage.setItem('sushriq_v2_initialized', 'true');
    } else {
      // Ensure existing staff users in localStorage have their default passwords if missing
      // and merge any newly added default users (e.g. additional admins)
      const users = this.getUsers();
      let changed = false;
      const updated = users.map((u) => {
        if (u.role !== 'patient' && !u.password) {
          const def = DEFAULT_USERS.find((d) => d.id === u.id || d.email?.toLowerCase() === u.email?.toLowerCase());
          if (def?.password) {
            changed = true;
            return { ...u, password: def.password };
          }
        }
        return u;
      });
      for (const def of DEFAULT_USERS) {
        const exists = updated.some(
          (u) => u.id === def.id || (def.email && u.email?.toLowerCase() === def.email.toLowerCase())
        );
        if (!exists) {
          updated.push(def);
          changed = true;
        }
      }
      if (changed) {
        this.setItem('users', updated);
      }
    }
  }

  // Session
  public getSession() {
    return this.getItem<any>('session', null);
  }

  public setSession(user: LocalUser, patient?: LocalPatient | null) {
    this.setItem('session', {
      user,
      patient: patient || null,
      token: `local_token_${Date.now()}`,
    });
  }

  public clearSession() {
    if (!this.isBrowser()) return;
    window.localStorage.removeItem('sushriq_session');
  }

  // Users
  public getUsers(): LocalUser[] {
    return this.getItem<LocalUser[]>('users', DEFAULT_USERS);
  }

  public findUserByEmail(email: string): LocalUser | undefined {
    return this.getUsers().find((u) => u.email?.toLowerCase() === email.trim().toLowerCase());
  }

  public findUserByPhone(phone: string): LocalUser | undefined {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    return this.getUsers().find((u) => u.phone && u.phone.replace(/\D/g, '').slice(-10) === cleanPhone);
  }

  public addUser(user: LocalUser) {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...user };
    } else {
      users.push(user);
    }
    this.setItem('users', users);
  }

  public updateUserPassword(emailOrId: string, newPassword: string): boolean {
    const users = this.getUsers();
    const targetKey = emailOrId.trim().toLowerCase();
    let updated = false;
    const nextUsers = users.map((u) => {
      if (u.id.toLowerCase() === targetKey || u.email?.toLowerCase() === targetKey) {
        updated = true;
        return { ...u, password: newPassword, mustChangePassword: false };
      }
      return u;
    });
    if (updated) {
      this.setItem('users', nextUsers);
    }
    return updated;
  }

  public createPasswordResetCode(email: string): { code: string; expiresAt: number } | null {
    const user = this.findUserByEmail(email);
    if (!user || user.role === 'patient') {
      return null;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    const codes = this.getItem<Record<string, { code: string; expiresAt: number }>>('reset_codes', {});
    codes[user.email!.toLowerCase()] = { code, expiresAt };
    this.setItem('reset_codes', codes);
    return { code, expiresAt };
  }

  public verifyAndResetPassword(email: string, code: string, newPassword: string): { ok: boolean; reason?: string } {
    const key = email.trim().toLowerCase();
    const codes = this.getItem<Record<string, { code: string; expiresAt: number }>>('reset_codes', {});
    const entry = codes[key];
    if (!entry) {
      return { ok: false, reason: 'No active reset request found for this email. Please request a new code.' };
    }
    if (Date.now() > entry.expiresAt) {
      delete codes[key];
      this.setItem('reset_codes', codes);
      return { ok: false, reason: 'Verification code has expired. Please request a new code.' };
    }
    if (entry.code !== code.trim()) {
      return { ok: false, reason: 'Invalid 6-digit verification code.' };
    }
    const updated = this.updateUserPassword(key, newPassword);
    if (!updated) {
      return { ok: false, reason: 'Account not found.' };
    }
    delete codes[key];
    this.setItem('reset_codes', codes);
    return { ok: true };
  }

  // Patients
  public getPatients(): LocalPatient[] {
    return this.getItem<LocalPatient[]>('patients', DEFAULT_PATIENTS);
  }

  public findPatientById(id: string): LocalPatient | undefined {
    return this.getPatients().find((p) => p.id === id || p.userId === id);
  }

  public findPatientByPhone(phone: string): LocalPatient | undefined {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    return this.getPatients().find((p) => p.phone.replace(/\D/g, '').slice(-10) === cleanPhone);
  }

  public addPatient(patient: LocalPatient) {
    const patients = this.getPatients();
    const idx = patients.findIndex((p) => p.id === patient.id);
    if (idx >= 0) {
      patients[idx] = { ...patients[idx], ...patient };
    } else {
      patients.push(patient);
    }
    this.setItem('patients', patients);
  }

  // Doctors
  public getDoctors(): LocalDoctor[] {
    return this.getItem<LocalDoctor[]>('doctors', DEFAULT_DOCTORS);
  }

  public findDoctorByUserId(userId: string): LocalDoctor | undefined {
    return this.getDoctors().find((d) => d.userId === userId);
  }

  public saveDoctors(doctors: LocalDoctor[]) {
    this.setItem('doctors', doctors);
  }

  public addDoctor(doctor: LocalDoctor) {
    const docs = this.getDoctors();
    const idx = docs.findIndex((d) => d.id === doctor.id || d.userId === doctor.userId);
    if (idx >= 0) {
      docs[idx] = doctor;
    } else {
      docs.push(doctor);
    }
    this.saveDoctors(docs);
  }

  // Hospitals
  public getHospitals(): LocalHospital[] {
    return this.getItem<LocalHospital[]>('hospitals', DEFAULT_HOSPITALS);
  }

  public addHospital(hosp: LocalHospital) {
    const hosps = this.getHospitals();
    hosps.push(hosp);
    this.setItem('hospitals', hosps);
  }

  public toggleHospitalStatus(id: string) {
    const hosps = this.getHospitals();
    const target = hosps.find((h) => h.id === id);
    if (target) {
      target.status = target.status === 'active' ? 'inactive' : 'active';
      this.setItem('hospitals', hosps);
    }
  }

  // Queue
  public getQueue(): LocalQueueEntry[] {
    return this.getItem<LocalQueueEntry[]>('queue', DEFAULT_QUEUE);
  }

  public addQueueEntry(entry: LocalQueueEntry) {
    const queue = this.getQueue();
    queue.unshift(entry);
    this.setItem('queue', queue);
    return entry;
  }

  public updateQueueStatus(id: string, status: LocalQueueEntry['status']) {
    const queue = this.getQueue();
    const entry = queue.find((q) => q.id === id);
    if (entry) {
      entry.status = status;
      this.setItem('queue', queue);
    }
  }

  public updateQueueOpNumber(id: string, opNumber: string) {
    const queue = this.getQueue();
    const entry = queue.find((q) => q.id === id);
    if (entry) {
      entry.opNumber = opNumber;
      this.setItem('queue', queue);
    }
  }

  // Records
  public getRecords(patientId?: string): LocalRecord[] {
    const all = this.getItem<LocalRecord[]>('records', DEFAULT_RECORDS);
    if (patientId) {
      return all.filter((r) => r.patientId === patientId);
    }
    return all;
  }

  public addRecord(record: LocalRecord) {
    const records = this.getRecords();
    const idx = records.findIndex((r) => r.id === record.id);
    if (idx >= 0) {
      records[idx] = { ...records[idx], ...record };
    } else {
      records.unshift(record);
    }
    if (!this.isBrowser()) return;
    try {
      window.localStorage.setItem('sushriq_records', JSON.stringify(records));
    } catch {
      // Quota exceeded: strip oversized inline data URLs so record metadata still persists
      const compact = records.map((r) => {
        if (r.fileUrl && r.fileUrl.startsWith('data:') && r.fileUrl.length > 100000) {
          return { ...r, fileUrl: `idb://${r.id}`, filePath: `idb://${r.id}` };
        }
        return r;
      });
      this.setItem('records', compact);
    }
  }

  // Prescriptions
  public getPrescriptions(patientId?: string): LocalPrescription[] {
    const all = this.getItem<LocalPrescription[]>('prescriptions', DEFAULT_PRESCRIPTIONS);
    if (patientId) {
      return all.filter((p) => p.patientId === patientId);
    }
    return all;
  }

  public addPrescription(rx: LocalPrescription) {
    const rxs = this.getPrescriptions();
    rxs.unshift(rx);
    this.setItem('prescriptions', rxs);
  }

  // Consultations & Messages
  public getConsultations(): any[] {
    return this.getItem<any[]>('consultations', []);
  }

  public addConsultation(c: any) {
    const list = this.getConsultations();
    const idx = list.findIndex((item) => item.id === c.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...c };
    } else {
      list.unshift(c);
    }
    this.setItem('consultations', list);
    return c;
  }

  public updateConsultation(id: string, patch: Record<string, any>) {
    const list = this.getConsultations();
    const idx = list.findIndex((item) => item.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...patch };
      this.setItem('consultations', list);
    }
  }

  public getMessages(consultationId: string): any[] {
    const all = this.getItem<any[]>('messages', []);
    return all.filter((m) => m.consultationId === consultationId);
  }

  public addMessage(msg: any) {
    const all = this.getItem<any[]>('messages', []);
    all.push(msg);
    this.setItem('messages', all);
    return msg;
  }
}

export const localDb = new LocalStorageDatabase();
localDb.init();
