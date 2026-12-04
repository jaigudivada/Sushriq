/**
 * Sushriq Client API Layer
 * - Authentication: Firebase Auth (with .demo offline fallback)
 * - Clinical & Operational Data: Cloud Firestore (synced across all devices)
 * - Medical Files (PDFs / Images): Cloudinary
 */
import { localDb, LocalUser, LocalPatient, LocalQueueEntry } from './localStorageDb';
import { cloudDb } from './firestoreDb';
import { PROCEDURE_PRICING_DATABASE, MEDICINE_PRICE_DATABASE } from './healthcareSolutionsData';
import { uploadFileToCloudinary } from './cloudinary';
import { firebaseAuth } from './firebaseAuth';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  updatePassword,
} from 'firebase/auth';

export interface ApiError {
  code: string;
  message: string;
}

// -------------------------------------------------------------
// AUTHENTICATION API
// -------------------------------------------------------------
export const authApi = {
  async getMe() {
    const session = localDb.getSession();
    if (session && session.user) {
      return {
        status: 'authenticated' as const,
        user: session.user,
        patient: session.patient || undefined,
      };
    }
    return {
      status: 'anonymous' as const,
      user: null,
      patient: undefined,
    };
  },

  async loginStaff(email: string, pass: string) {
    const cleanEmail = email.trim();

    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, pass);
      const cloudUser = await cloudDb.findUserByEmail(cleanEmail).catch(() => undefined);
      const localFallback = localDb.findUserByEmail(cleanEmail);
      const baseUser = cloudUser || localFallback;

      const userRecord: LocalUser = baseUser || {
        id: cred.user.uid,
        role: 'main_admin',
        name: cred.user.displayName || cleanEmail.split('@')[0],
        email: cred.user.email || cleanEmail,
        status: 'active',
      };
      if (userRecord.status === 'inactive') {
        await firebaseSignOut(firebaseAuth).catch(() => {});
        throw { code: 'ACCOUNT_DISABLED', message: 'This staff account is currently inactive.' };
      }
      if (!cloudUser) {
        await cloudDb.addUser(userRecord).catch(() => {});
      }
      const { password: _hidden, ...safeUser } = userRecord;
      localDb.setSession(safeUser);
      return { user: safeUser };
    } catch (fbErr: any) {
      if (fbErr?.code === 'ACCOUNT_DISABLED') {
        throw fbErr;
      }
      const localUser = localDb.findUserByEmail(cleanEmail);
      if (cleanEmail.toLowerCase().endsWith('.demo') && localUser && localUser.role !== 'patient') {
        if (localUser.status === 'inactive') {
          throw { code: 'ACCOUNT_DISABLED', message: 'This staff account is currently inactive.' };
        }
        if (localUser.password && localUser.password !== pass) {
          throw { code: 'INVALID_CREDENTIALS', message: 'Invalid staff email or password.' };
        }
        const { password: _hidden, ...safeUser } = localUser;
        localDb.setSession(safeUser);
        return { user: safeUser };
      }

      const code = fbErr?.code || 'INVALID_CREDENTIALS';
      if (code === 'auth/too-many-requests') {
        throw { code, message: 'Too many failed attempts. Please try again later or reset your password.' };
      }
      throw { code, message: 'Invalid staff email or password.' };
    }
  },

  async requestOtp(_phone: string) {
    return {
      message: 'OTP sent: 123456',
      devOtp: '123456',
    };
  },

  async verifyOtp(phone: string, _code: string) {
    let patient = await cloudDb.findPatientByPhone(phone);
    let user = await cloudDb.findUserByPhone(phone);

    if (!patient || !user) {
      const userId = `pat-${Date.now()}`;
      user = {
        id: userId,
        role: 'patient',
        name: 'Demo Patient',
        phone,
        status: 'active',
      };
      patient = {
        id: userId,
        userId,
        name: 'Demo Patient',
        phone,
        universalHealthId: `ABHA-2026-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
        opNumber: `OP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        age: 30,
        gender: 'Other',
        bloodGroup: 'O+',
        allergies: [],
        chronicConditions: [],
        implantedDevices: [],
        emergencyContact: {
          name: 'Emergency Contact',
          phone,
          relation: 'Family',
        },
      };
      await cloudDb.addUser(user);
      await cloudDb.addPatient(patient);
    }

    localDb.setSession(user, patient);
    return { user, patient, requiresRegistration: false };
  },

  async registerPatient(data: {
    phone: string;
    name: string;
    age: number;
    gender: string;
    bloodGroup: string;
    allergies?: string;
    chronicConditions?: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyContactRelation: string;
  }) {
    const userId = `pat-${Date.now()}`;
    const user: LocalUser = {
      id: userId,
      role: 'patient',
      name: data.name,
      phone: data.phone,
      status: 'active',
    };
    const patient: LocalPatient = {
      id: userId,
      userId,
      name: data.name,
      phone: data.phone,
      universalHealthId: `ABHA-2026-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
      opNumber: `OP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      age: data.age,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      allergies: data.allergies ? [{ allergen: data.allergies, severity: 'MODERATE', reaction: 'Reported allergy' }] : [],
      chronicConditions: data.chronicConditions ? [data.chronicConditions] : [],
      implantedDevices: [],
      emergencyContact: {
        name: data.emergencyContactName,
        phone: data.emergencyContactPhone,
        relation: data.emergencyContactRelation,
      },
    };

    await cloudDb.addUser(user);
    await cloudDb.addPatient(patient);
    localDb.setSession(user, patient);
    return { user, patient };
  },

  async logout() {
    localDb.clearSession();
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // ignore
    }
  },

  async changePassword(newPassword: string) {
    const session = localDb.getSession();
    if (!session?.user?.id) {
      throw { code: 'UNAUTHORIZED', message: 'You must be signed in to change your password.' };
    }
    if (firebaseAuth.currentUser) {
      await updatePassword(firebaseAuth.currentUser, newPassword);
    }
    localDb.updateUserPassword(session.user.id, newPassword);
    return { message: 'Password updated successfully.' };
  },

  async resetPassword(userId: string, newPassword: string) {
    localDb.updateUserPassword(userId, newPassword);
    return { message: 'Password reset successfully.' };
  },

  async requestPasswordReset(email: string) {
    const trimmed = email.trim();
    if (!trimmed) {
      throw { code: 'VALIDATION_ERROR', message: 'Please enter your registered email address.' };
    }
    try {
      await sendPasswordResetEmail(firebaseAuth, trimmed);
      return {
        message: `Password reset email sent to ${trimmed}. Check your inbox (and spam folder) and click the link to set your new password.`,
      };
    } catch (fbErr: any) {
      const code = fbErr?.code || 'RESET_FAILED';
      if (code === 'auth/user-not-found') {
        throw { code, message: 'No Firebase Auth account found with that email address.' };
      }
      if (code === 'auth/invalid-email') {
        throw { code, message: 'Please enter a valid email address.' };
      }
      if (code === 'auth/too-many-requests') {
        throw { code, message: 'Too many requests. Please wait a few minutes before trying again.' };
      }
      throw { code, message: fbErr?.message || 'Failed to send password reset email.' };
    }
  },
};

// -------------------------------------------------------------
// HOSPITALS API (Cloud Firestore)
// -------------------------------------------------------------
export const hospitalsApi = {
  async list() {
    return cloudDb.getHospitals();
  },

  async create(data: {
    name: string;
    code: string;
    city: string;
    address: string;
    contactNumber: string;
    email: string;
    departments?: string[];
  }) {
    const hosp = {
      id: `hosp-${Date.now()}`,
      name: data.name,
      code: data.code,
      city: data.city,
      address: data.address,
      contactNumber: data.contactNumber,
      email: data.email,
      status: 'active' as const,
      departments: data.departments || ['General Medicine', 'Emergency Care'],
    };
    await cloudDb.addHospital(hosp);
    return hosp;
  },

  async toggleStatus(id: string, _currentStatus: string) {
    await cloudDb.toggleHospitalStatus(id);
    return { message: 'Status updated' };
  },

  async delete(id: string) {
    await cloudDb.deleteHospital(id);
    return { message: 'Hospital removed' };
  },
};

// -------------------------------------------------------------
// STAFF API (Cloud Firestore + Firebase Auth)
// -------------------------------------------------------------
export const staffApi = {
  async list(hospitalId?: string, role?: string) {
    let users = (await cloudDb.getUsers()).filter((u) => u.role !== 'patient');
    if (hospitalId) users = users.filter((u) => u.hospitalId === hospitalId);
    if (role) users = users.filter((u) => u.role === role);

    const doctors = await cloudDb.getDoctors();
    return users.map((u) => {
      const docMeta = doctors.find((d) => d.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        hospital_id: u.hospitalId,
        status: u.status,
        specialty: docMeta?.specialty,
        qualifications: docMeta?.qualifications,
      };
    });
  },

  async create(data: {
    name: string;
    email: string;
    password: string;
    role: string;
    hospitalId: string;
    specialty?: string;
    qualifications?: string;
  }) {
    const id = `user-${Date.now()}`;
    const user: LocalUser = {
      id,
      name: data.name,
      email: data.email,
      role: data.role as any,
      hospitalId: data.hospitalId,
      status: 'active',
    };
    await cloudDb.addUser(user);

    // Also register in Firebase Auth so login & password reset work across devices
    try {
      const apiKey = firebaseAuth.app.options.apiKey;
      if (apiKey) {
        await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: data.email, password: data.password, returnSecureToken: false }),
        });
      }
    } catch {
      // ignore if already exists in Firebase Auth
    }

    return user;
  },

  async toggleStatus(id: string) {
    await cloudDb.toggleUserStatus(id);
    return { message: 'Staff status updated' };
  },

  async delete(id: string) {
    await cloudDb.deleteUser(id);
    return { message: 'Staff member removed' };
  },
};

// -------------------------------------------------------------
// DOCTOR API (Cloud Firestore)
// -------------------------------------------------------------
export const doctorApi = {
  async getDirectory(city?: string, specialty?: string) {
    let docs = await cloudDb.getDoctors();
    if (city && city !== 'All cities') {
      docs = docs.filter((d) => d.city.toLowerCase() === city.toLowerCase());
    }
    if (specialty && specialty !== 'All specialties') {
      docs = docs.filter((d) => d.specialty.toLowerCase().includes(specialty.toLowerCase()));
    }
    return docs;
  },

  async getMe() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    const docs = await cloudDb.getDoctors();
    return docs.find((d) => d.userId === session.user.id) || docs[0];
  },

  async setAvailability(isAvailable: boolean) {
    const session = localDb.getSession();
    if (session?.user?.id) {
      await cloudDb.setDoctorAvailability(session.user.id, isAvailable);
    }
    return { message: 'Availability updated' };
  },

  async getQueue() {
    return cloudDb.getQueue();
  },

  async getIncoming() {
    return null;
  },
};

// -------------------------------------------------------------
// PATIENT API (Cloud Firestore)
// -------------------------------------------------------------
export const patientApi = {
  async getMe() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    return (await cloudDb.findPatientById(session.user.id)) || (await cloudDb.getPatients())[0];
  },

  async search(queryText: string) {
    const q = queryText.toLowerCase();
    const all = await cloudDb.getPatients();
    return all.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.opNumber.toLowerCase().includes(q) ||
        p.universalHealthId.toLowerCase().includes(q)
    );
  },

  async lookupPassport(queryText: string) {
    const patients = await this.search(queryText);
    const pat = patients[0] || (await cloudDb.getPatients())[0];
    const records = await cloudDb.getRecords(pat.id);
    const prescriptions = await cloudDb.getPrescriptions(pat.id);

    return {
      patient: pat,
      allergies: pat.allergies,
      activeMedications: prescriptions.flatMap((p) => p.medications),
      records,
      historySummary: {
        totalEncounters: records.length + 1,
        lastHospital: 'Apollo Health City',
        primaryDoctor: 'Dr. Vikramaditya Reddy',
      },
    };
  },

  async getConsentedSummary(patientId: string) {
    const pat = (await cloudDb.findPatientById(patientId)) || (await cloudDb.getPatients())[0];
    const records = await cloudDb.getRecords(pat.id);
    const prescriptions = await cloudDb.getPrescriptions(pat.id);

    return {
      patient: pat,
      allergies: pat.allergies,
      activeMedications: prescriptions.flatMap((p) => p.medications),
      records,
    };
  },
};

// -------------------------------------------------------------
// QUEUE API (OPD Visits - Cloud Firestore)
// -------------------------------------------------------------
export const queueApi = {
  async getHospitalQueue(hospitalId?: string) {
    const queue = await cloudDb.getQueue();
    if (hospitalId) {
      return queue.filter((q) => q.hospitalId === hospitalId);
    }
    return queue;
  },

  async getActiveSession() {
    const session = localDb.getSession();
    const queue = await cloudDb.getQueue();
    if (!session || !session.patient) {
      return queue[0] || null;
    }
    const myQueue = queue.find((q) => q.patientId === session.patient.id && q.status !== 'completed');
    return myQueue || queue[0] || null;
  },

  async getByOpNumber(opNumber: string) {
    const queue = await cloudDb.getQueue();
    return queue.find((q) => q.opNumber === opNumber) || queue[0];
  },

  async checkIn(data: { patientId: string; hospitalId: string; doctorId?: string; vitals?: any }) {
    const patient = await cloudDb.findPatientById(data.patientId);
    const newEntry: LocalQueueEntry = {
      id: `queue-${Date.now()}`,
      opNumber: patient?.opNumber || `OP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      patientId: data.patientId,
      patientName: patient?.name || 'Walk-in Patient',
      doctorId: data.doctorId || 'doc-vikram',
      doctorName: 'Dr. Vikramaditya Reddy',
      hospitalId: data.hospitalId,
      hospitalName: 'Apollo Health City',
      status: 'waiting',
      priority: 'Normal',
      vitals: data.vitals || {
        bp: '120/80 mmHg',
        pulse: 72,
        spo2: 99,
        temp: 98.6,
        weight: 68,
        complaint: 'Routine outpatient consultation',
      },
      registeredAt: new Date().toISOString(),
      checkedInAt: new Date().toISOString(),
    };
    await cloudDb.addQueueEntry(newEntry);
    return newEntry;
  },

  async updateStatus(id: string, status: string) {
    await cloudDb.updateQueueStatus(id, status as any);
    return { message: 'Status updated' };
  },
};

// -------------------------------------------------------------
// RECORDS API (Cloud Firestore + Cloudinary)
// -------------------------------------------------------------
export const recordsApi = {
  async getPatientRecords(patientId: string) {
    return cloudDb.getRecords(patientId);
  },

  async uploadRecord(formData: FormData) {
    const id = `rec-${Date.now()}`;
    const file = formData.get('file') as File | null;
    const patientId = (formData.get('patientId') as string) || 'pat-rahul';
    const docType = (formData.get('documentType') as string) || 'Clinical Document';
    const title = (formData.get('title') as string) || (file ? file.name.replace(/\.[^/.]+$/, '') : 'Clinical Diagnostic Report');
    const vitalsRaw = formData.get('vitals') as string | null;

    let vitals: Record<string, any> | undefined;
    if (vitalsRaw) {
      try {
        vitals = JSON.parse(vitalsRaw);
      } catch {
        vitals = undefined;
      }
    }

    let fileUrl: string | null = null;
    if (file && file instanceof File) {
      fileUrl = await uploadFileToCloudinary(file, `sushriq_records/${patientId}`);
    }

    const rec = {
      id,
      patientId,
      type: docType,
      title,
      hospitalName: 'Apollo Health City',
      doctorName: 'Attending Physician',
      ...(vitals ? { vitals } : {}),
      fileUrl,
      filePath: fileUrl,
      fileName: file?.name || null,
      createdAt: new Date().toISOString(),
    };
    await cloudDb.addRecord(rec);
    return {
      message: fileUrl ? 'Record uploaded to Cloudinary and saved to Firestore.' : 'Record saved to Firestore.',
      recordId: id,
      fileUrl,
    };
  },
};

// -------------------------------------------------------------
// CONSULTATION API (Tele-Clinic - Cloud Firestore)
// -------------------------------------------------------------
export const consultationApi = {
  async request(doctorId: string, consentScope = 'summary_and_prescriptions') {
    const id = `tele-${Date.now()}`;
    const c = {
      id,
      doctorId,
      doctorName: 'Dr. Vikramaditya Reddy',
      patientId: 'pat-rahul',
      patientName: 'Rahul Mehra',
      status: 'in_progress',
      consentScope,
      createdAt: new Date().toISOString(),
    };
    await cloudDb.addConsultation(c);
    return c;
  },

  async get(id: string) {
    const all = await cloudDb.getConsultations();
    const c = all.find((item) => item.id === id);
    if (c) return c;
    return {
      id,
      doctorId: 'doc-vikram',
      doctorName: 'Dr. Vikramaditya Reddy',
      patientId: 'pat-rahul',
      patientName: 'Rahul Mehra',
      status: 'in_progress',
      createdAt: new Date().toISOString(),
    };
  },

  async accept(id: string) {
    await cloudDb.updateConsultationStatus(id, 'in_progress').catch(() => {});
    return { message: 'Accepted' };
  },

  async decline(id: string) {
    await cloudDb.updateConsultationStatus(id, 'declined').catch(() => {});
    return { message: 'Declined' };
  },

  async end(id: string) {
    await cloudDb.updateConsultationStatus(id, 'completed', { durationSeconds: 180 }).catch(() => {});
    return { message: 'Call completed', durationSeconds: 180 };
  },

  async getMessages(id: string) {
    return cloudDb.getMessages(id);
  },

  async sendMessage(id: string, content: string) {
    const msg = {
      id: `msg-${Date.now()}`,
      consultationId: id,
      content,
      senderRole: 'patient',
      createdAt: new Date().toISOString(),
    };
    await cloudDb.addMessage(msg);
    return msg;
  },

  async createPrescription(id: string, data: {
    diagnosis: string;
    medications: Array<{ name: string; dosage: string; frequency: string; duration: string; instructions?: string }>;
    advice?: string;
    followUpDate?: string;
  }) {
    const rxNumber = `RX-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const rx = {
      id: `rx-${Date.now()}`,
      consultationId: id,
      patientId: 'pat-rahul',
      doctorId: 'doc-vikram',
      rxNumber,
      diagnosis: data.diagnosis,
      medications: data.medications,
      ...(data.advice ? { advice: data.advice } : {}),
      ...(data.followUpDate ? { followUpDate: data.followUpDate } : {}),
      createdAt: new Date().toISOString(),
    };
    await cloudDb.addPrescription(rx);
    return { message: 'Prescription issued', rxNumber, prescriptionId: rx.id };
  },
};

// -------------------------------------------------------------
// CATALOG API (Transparent Pricing)
// -------------------------------------------------------------
export const catalogApi = {
  async getMedicines(search?: string, category?: string) {
    let meds = MEDICINE_PRICE_DATABASE;
    if (search) {
      const q = search.toLowerCase();
      meds = meds.filter((m) => m.name.toLowerCase().includes(q) || m.genericMolecule.toLowerCase().includes(q));
    }
    if (category && category !== 'All') {
      meds = meds.filter((m) => m.category === category);
    }
    return meds;
  },

  async getProcedures(search?: string, category?: string) {
    let procs = PROCEDURE_PRICING_DATABASE;
    if (search) {
      const q = search.toLowerCase();
      procs = procs.filter((p) => p.name.toLowerCase().includes(q) || p.specialty.toLowerCase().includes(q));
    }
    if (category && category !== 'All') {
      procs = procs.filter((p) => p.specialty === category);
    }
    return procs;
  },
};

// -------------------------------------------------------------
// WEBSOCKET FACTORY (Browser-safe Event Dispatcher)
// -------------------------------------------------------------
export function createWebSocket(onMessage: (msg: any) => void): WebSocket {
  const mockWs: any = {
    readyState: 1,
    send: (data: string) => {
      try {
        const parsed = JSON.parse(data);
        if (parsed.type === 'chat_message') {
          onMessage({
            type: 'chat_message',
            message: {
              id: `msg-${Date.now()}`,
              content: parsed.content,
              senderRole: 'client',
              createdAt: new Date().toISOString(),
            },
          });
        }
      } catch {
        // ignore
      }
    },
    close: () => {},
  };

  if (typeof window !== 'undefined' && window.location.hostname === 'localhost' && window.location.port !== '5173') {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          onMessage(parsed);
        } catch {
          // ignore
        }
      };
      return ws;
    } catch {
      return mockWs as WebSocket;
    }
  }

  return mockWs as WebSocket;
}
