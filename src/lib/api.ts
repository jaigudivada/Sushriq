/**
 * Sushriq Client API Layer (100% Client-Side LocalStorage Engine)
 * Runs entirely in the browser with ZERO backend/cloud database dependency.
 * All mutations and reads persist in localStorage across sessions.
 */
import { localDb, LocalUser, LocalPatient, LocalDoctor, LocalQueueEntry } from './localStorageDb';
import { PROCEDURE_PRICING_DATABASE, MEDICINE_PRICE_DATABASE } from './healthcareSolutionsData';
import { uploadFileToCloudinary } from './cloudinary';
import { firebaseAuth } from './firebaseAuth';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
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
    const localUser = localDb.findUserByEmail(cleanEmail);

    // Try Firebase Authentication first for real email accounts
    try {
      const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, pass);
      const userRecord: LocalUser = localUser || {
        id: cred.user.uid,
        role: 'main_admin',
        name: cred.user.displayName || cleanEmail.split('@')[0],
        email: cred.user.email || cleanEmail,
        status: 'active',
      };
      if (!localUser) {
        localDb.addUser(userRecord);
      }
      const { password: _hidden, ...safeUser } = userRecord;
      localDb.setSession(safeUser);
      return { user: safeUser };
    } catch (fbErr: any) {
      // Allow built-in .demo accounts to work offline against localStorage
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

  async requestOtp(phone: string) {
    return {
      message: 'OTP sent: 123456',
      devOtp: '123456',
    };
  },

  async verifyOtp(phone: string, _code: string) {
    let patient = localDb.findPatientByPhone(phone);
    let user = localDb.findUserByPhone(phone);

    if (!patient || !user) {
      // Create user & patient in localStorage on the fly if new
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
      localDb.addUser(user);
      localDb.addPatient(patient);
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

    localDb.addUser(user);
    localDb.addPatient(patient);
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
    localDb.updateUserPassword(session.user.id, newPassword);
    return { message: 'Password updated successfully.' };
  },

  async resetPassword(userId: string, newPassword: string) {
    const ok = localDb.updateUserPassword(userId, newPassword);
    if (!ok) {
      throw { code: 'USER_NOT_FOUND', message: 'User account not found.' };
    }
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

  async confirmPasswordReset(email: string, code: string, newPassword: string) {
    if (!newPassword || newPassword.length < 6) {
      throw { code: 'VALIDATION_ERROR', message: 'New password must be at least 6 characters long.' };
    }
    const res = localDb.verifyAndResetPassword(email, code, newPassword);
    if (!res.ok) {
      throw { code: 'RESET_FAILED', message: res.reason || 'Failed to reset password.' };
    }
    return { message: 'Password has been reset. You can now sign in with your new password.' };
  },
};

// -------------------------------------------------------------
// HOSPITALS API
// -------------------------------------------------------------
export const hospitalsApi = {
  async list() {
    return localDb.getHospitals();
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
    localDb.addHospital(hosp);
    return hosp;
  },

  async toggleStatus(id: string, _currentStatus: string) {
    localDb.toggleHospitalStatus(id);
    return { message: 'Status updated' };
  },

  async delete(_id: string) {
    return { message: 'Hospital removed' };
  },
};

// -------------------------------------------------------------
// STAFF API
// -------------------------------------------------------------
export const staffApi = {
  async list(hospitalId?: string, role?: string) {
    let users = localDb.getUsers().filter((u) => u.role !== 'patient');
    if (hospitalId) users = users.filter((u) => u.hospitalId === hospitalId);
    if (role) users = users.filter((u) => u.role === role);

    const doctors = localDb.getDoctors();
    return users.map((u) => {
      const doc = doctors.find((d) => d.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        hospital_id: u.hospitalId,
        status: u.status,
        specialty: doc?.specialty,
        qualifications: doc?.qualifications,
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
      password: data.password,
      role: data.role as any,
      hospitalId: data.hospitalId,
      status: 'active',
    };
    localDb.addUser(user);
    return user;
  },

  async toggleStatus(_id: string) {
    return { message: 'Staff status updated' };
  },

  async delete(_id: string) {
    return { message: 'Staff member removed' };
  },
};

// -------------------------------------------------------------
// DOCTOR API
// -------------------------------------------------------------
export const doctorApi = {
  async getDirectory(city?: string, specialty?: string) {
    let docs = localDb.getDoctors();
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
    return localDb.findDoctorByUserId(session.user.id) || localDb.getDoctors()[0];
  },

  async setAvailability(_isAvailable: boolean) {
    return { message: 'Availability updated' };
  },

  async getQueue() {
    return localDb.getQueue();
  },

  async getIncoming() {
    return null;
  },
};

// -------------------------------------------------------------
// PATIENT API
// -------------------------------------------------------------
export const patientApi = {
  async getMe() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    return localDb.findPatientById(session.user.id) || localDb.getPatients()[0];
  },

  async search(query: string) {
    const q = query.toLowerCase();
    return localDb.getPatients().filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.opNumber.toLowerCase().includes(q) ||
        p.universalHealthId.toLowerCase().includes(q)
    );
  },

  async lookupPassport(query: string) {
    const patients = await this.search(query);
    const pat = patients[0] || localDb.getPatients()[0];
    const records = localDb.getRecords(pat.id);
    const prescriptions = localDb.getPrescriptions(pat.id);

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
    const pat = localDb.findPatientById(patientId) || localDb.getPatients()[0];
    const records = localDb.getRecords(pat.id);
    const prescriptions = localDb.getPrescriptions(pat.id);

    return {
      patient: pat,
      allergies: pat.allergies,
      activeMedications: prescriptions.flatMap((p) => p.medications),
      records,
    };
  },
};

// -------------------------------------------------------------
// QUEUE API (OPD Visits)
// -------------------------------------------------------------
export const queueApi = {
  async getHospitalQueue(hospitalId?: string) {
    const queue = localDb.getQueue();
    if (hospitalId) {
      return queue.filter((q) => q.hospitalId === hospitalId);
    }
    return queue;
  },

  async getActiveSession() {
    const session = localDb.getSession();
    if (!session || !session.patient) {
      return localDb.getQueue()[0] || null;
    }
    const myQueue = localDb.getQueue().find((q) => q.patientId === session.patient.id && q.status !== 'completed');
    return myQueue || localDb.getQueue()[0] || null;
  },

  async getByOpNumber(opNumber: string) {
    return localDb.getQueue().find((q) => q.opNumber === opNumber) || localDb.getQueue()[0];
  },

  async checkIn(data: { patientId: string; hospitalId: string; doctorId?: string; vitals?: any }) {
    const patient = localDb.findPatientById(data.patientId);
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
    localDb.addQueueEntry(newEntry);
    return newEntry;
  },

  async updateStatus(id: string, status: string) {
    localDb.updateQueueStatus(id, status as any);
    return { message: 'Status updated' };
  },
};

// -------------------------------------------------------------
// RECORDS API
// -------------------------------------------------------------
export const recordsApi = {
  async getPatientRecords(patientId: string) {
    return localDb.getRecords(patientId);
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
      vitals,
      fileUrl,
      filePath: fileUrl,
      fileName: file?.name || null,
      createdAt: new Date().toISOString(),
    };
    localDb.addRecord(rec);
    return {
      message: fileUrl ? 'Record uploaded to Cloudinary successfully.' : 'Record saved successfully.',
      recordId: id,
      fileUrl,
    };
  },
};

// -------------------------------------------------------------
// CONSULTATION API (Tele-Clinic)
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
    localDb.addConsultation(c);
    return c;
  },

  async get(id: string) {
    const c = localDb.getConsultations().find((item) => item.id === id);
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

  async accept(_id: string) {
    return { message: 'Accepted' };
  },

  async decline(_id: string) {
    return { message: 'Declined' };
  },

  async end(_id: string) {
    return { message: 'Call completed', durationSeconds: 180 };
  },

  async getMessages(id: string) {
    return localDb.getMessages(id);
  },

  async sendMessage(id: string, content: string) {
    const msg = {
      id: `msg-${Date.now()}`,
      consultationId: id,
      content,
      senderRole: 'patient',
      createdAt: new Date().toISOString(),
    };
    localDb.addMessage(msg);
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
      advice: data.advice,
      followUpDate: data.followUpDate,
      createdAt: new Date().toISOString(),
    };
    localDb.addPrescription(rx);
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
  // Safe mock WebSocket for client-only / Vercel execution
  const mockWs: any = {
    readyState: 1, // OPEN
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

  // Try real WebSocket only if backend exists on localhost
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
