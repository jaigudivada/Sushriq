import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { firestoreDb, firebaseAuth } from './firebaseAuth';
import {
  localDb,
  LocalUser,
  LocalPatient,
  LocalDoctor,
  LocalQueueEntry,
  LocalRecord,
  LocalPrescription,
  LocalHospital,
} from './localStorageDb';

let seedPromise: Promise<void> | null = null;

/**
 * Sanitizes document IDs to prevent path traversal ('/') or empty segment errors.
 */
function sanitizeId(raw: string): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'invalid_id';
}

/**
 * Ensures Firestore has the initial hospitals, staff, doctors, patients, queue,
 * records, and prescriptions seeded once. Safe to call concurrently.
 */
async function ensureSeeded(): Promise<void> {
  if (!firebaseAuth.currentUser) {
    return;
  }
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const hospSnap = await getDocs(collection(firestoreDb, 'hospitals'));
        if (hospSnap.empty) {
          const hospitals = localDb.getHospitals();
          const users = localDb.getUsers();
          const doctors = localDb.getDoctors();
          const patients = localDb.getPatients();
          const queue = localDb.getQueue();
          const records = localDb.getRecords();
          const prescriptions = localDb.getPrescriptions();

          await Promise.all([
            ...hospitals.map((h) => setDoc(doc(firestoreDb, 'hospitals', h.id), h)),
            ...users.map((u) => {
              const { password: _omit, ...safe } = u;
              return setDoc(doc(firestoreDb, 'users', u.id), safe);
            }),
            ...doctors.map((d) => setDoc(doc(firestoreDb, 'doctors', d.id), d)),
            ...patients.map((p) => setDoc(doc(firestoreDb, 'patients', p.id), p)),
            ...queue.map((q) => setDoc(doc(firestoreDb, 'queue', q.id), q)),
            ...records.map((r) => setDoc(doc(firestoreDb, 'records', r.id), r)),
            ...prescriptions.map((rx) => setDoc(doc(firestoreDb, 'prescriptions', rx.id), rx)),
          ]);
        } else {
          // Ensure admin-jai exists in Firestore users if added later
          const jaiRef = doc(firestoreDb, 'users', 'admin-jai');
          const jaiSnap = await getDoc(jaiRef);
          if (!jaiSnap.exists()) {
            await setDoc(jaiRef, {
              id: 'admin-jai',
              role: 'main_admin',
              name: 'Jai Manikanta (Admin)',
              email: 'gudivadajaimanikanta@gmail.com',
              status: 'active',
            });
          }
        }
      } catch (err) {
        seedPromise = null;
        console.warn('[Firestore] Seed check failed:', err);
      }
    })();
  }
  return seedPromise;
}

export const cloudDb = {
  // Users
  async getUsers(): Promise<LocalUser[]> {
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'users'));
    return snap.docs.map((d) => d.data() as LocalUser);
  },

  async findUserByEmail(email: string): Promise<LocalUser | undefined> {
    await ensureSeeded();
    const all = await this.getUsers();
    return all.find((u) => u.email?.toLowerCase() === email.trim().toLowerCase());
  },

  async findUserByPhone(phone: string): Promise<LocalUser | undefined> {
    await ensureSeeded();
    const clean = phone.replace(/\D/g, '').slice(-10);
    const all = await this.getUsers();
    return all.find((u) => u.phone && u.phone.replace(/\D/g, '').slice(-10) === clean);
  },

  async addUser(user: LocalUser): Promise<void> {
    const { password: _omit, ...safe } = user;
    await setDoc(doc(firestoreDb, 'users', user.id), safe);
  },

  async toggleUserStatus(id: string): Promise<void> {
    const ref = doc(firestoreDb, 'users', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const curr = snap.data().status;
      await updateDoc(ref, { status: curr === 'active' ? 'inactive' : 'active' });
    }
  },

  async deleteUser(id: string): Promise<void> {
    await deleteDoc(doc(firestoreDb, 'users', sanitizeId(id)));
  },

  // Patients
  async getPatients(): Promise<LocalPatient[]> {
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'patients'));
    return snap.docs.map((d) => d.data() as LocalPatient);
  },

  async findPatientById(id: string): Promise<LocalPatient | undefined> {
    await ensureSeeded();
    const safeId = sanitizeId(id);
    const direct = await getDoc(doc(firestoreDb, 'patients', safeId));
    if (direct.exists()) return direct.data() as LocalPatient;
    const q = query(collection(firestoreDb, 'patients'), where('userId', '==', safeId));
    const snap = await getDocs(q);
    return snap.docs[0]?.data() as LocalPatient | undefined;
  },

  async findPatientByPhone(phone: string): Promise<LocalPatient | undefined> {
    const clean = phone.replace(/\D/g, '').slice(-10);
    const all = await this.getPatients();
    return all.find((p) => p.phone.replace(/\D/g, '').slice(-10) === clean);
  },

  async addPatient(patient: LocalPatient): Promise<void> {
    await setDoc(doc(firestoreDb, 'patients', sanitizeId(patient.id)), patient);
  },

  // Doctors
  async getDoctors(): Promise<LocalDoctor[]> {
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'doctors'));
    return snap.docs.map((d) => d.data() as LocalDoctor);
  },

  async findDoctorByUserId(userId: string): Promise<LocalDoctor | undefined> {
    const all = await this.getDoctors();
    return all.find((d) => d.userId === userId);
  },

  async setDoctorAvailability(userId: string, isAvailable: boolean): Promise<void> {
    const docMeta = await this.findDoctorByUserId(userId);
    if (docMeta) {
      await updateDoc(doc(firestoreDb, 'doctors', sanitizeId(docMeta.id)), {
        isAvailable,
        isOnline: isAvailable,
      });
    }
  },

  // Hospitals
  async getHospitals(): Promise<LocalHospital[]> {
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'hospitals'));
    return snap.docs.map((d) => d.data() as LocalHospital);
  },

  async addHospital(hosp: LocalHospital): Promise<void> {
    await setDoc(doc(firestoreDb, 'hospitals', sanitizeId(hosp.id)), hosp);
  },

  async toggleHospitalStatus(id: string): Promise<void> {
    const ref = doc(firestoreDb, 'hospitals', sanitizeId(id));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const curr = snap.data().status;
      await updateDoc(ref, { status: curr === 'active' ? 'inactive' : 'active' });
    }
  },

  async deleteHospital(id: string): Promise<void> {
    await deleteDoc(doc(firestoreDb, 'hospitals', sanitizeId(id)));
  },

  // Queue
  async getQueue(): Promise<LocalQueueEntry[]> {
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'queue'));
    const list = snap.docs.map((d) => d.data() as LocalQueueEntry);
    return list.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
  },

  async addQueueEntry(entry: LocalQueueEntry): Promise<LocalQueueEntry> {
    await setDoc(doc(firestoreDb, 'queue', sanitizeId(entry.id)), entry);
    return entry;
  },

  async updateQueueStatus(id: string, status: LocalQueueEntry['status']): Promise<void> {
    await updateDoc(doc(firestoreDb, 'queue', sanitizeId(id)), { status });
  },

  // Records
  async getRecords(patientId?: string): Promise<LocalRecord[]> {
    await ensureSeeded();
    const q = patientId
      ? query(collection(firestoreDb, 'records'), where('patientId', '==', patientId))
      : collection(firestoreDb, 'records');
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as LocalRecord);
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  },

  async addRecord(record: LocalRecord): Promise<void> {
    await setDoc(doc(firestoreDb, 'records', record.id), record);
  },

  // Prescriptions
  async getPrescriptions(patientId?: string): Promise<LocalPrescription[]> {
    await ensureSeeded();
    const q = patientId
      ? query(collection(firestoreDb, 'prescriptions'), where('patientId', '==', patientId))
      : collection(firestoreDb, 'prescriptions');
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as LocalPrescription);
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  },

  async addPrescription(rx: LocalPrescription): Promise<void> {
    await setDoc(doc(firestoreDb, 'prescriptions', rx.id), rx);
  },

  // Consultations & Messages
  async getConsultations(): Promise<any[]> {
    const snap = await getDocs(collection(firestoreDb, 'consultations'));
    return snap.docs.map((d) => d.data());
  },

  async addConsultation(c: any): Promise<any> {
    await setDoc(doc(firestoreDb, 'consultations', c.id), c);
    return c;
  },

  async updateConsultationStatus(id: string, status: string, extra?: Record<string, any>): Promise<void> {
    await updateDoc(doc(firestoreDb, 'consultations', id), { status, ...(extra || {}) });
  },

  async getMessages(consultationId: string): Promise<any[]> {
    const q = query(
      collection(firestoreDb, 'consultation_messages'),
      where('consultationId', '==', consultationId)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data());
    return list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  },

  async addMessage(msg: any): Promise<any> {
    await setDoc(doc(firestoreDb, 'consultation_messages', msg.id), msg);
    return msg;
  },
};
