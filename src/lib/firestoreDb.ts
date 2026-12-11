import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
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

function hasFirebaseAuth(): boolean {
  return Boolean(firebaseAuth.currentUser);
}

/**
 * Ensures Firestore has the initial hospitals, staff, doctors, patients, queue,
 * records, and prescriptions seeded once. Safe to call concurrently.
 */
async function ensureSeeded(): Promise<void> {
  if (!hasFirebaseAuth()) {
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
    if (!hasFirebaseAuth()) return localDb.getUsers();
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'users'));
      return snap.docs.map((d) => d.data() as LocalUser);
    } catch {
      return localDb.getUsers();
    }
  },

  async findUserByEmail(email: string): Promise<LocalUser | undefined> {
    const all = await this.getUsers();
    return all.find((u) => u.email?.toLowerCase() === email.trim().toLowerCase());
  },

  async findUserByPhone(phone: string): Promise<LocalUser | undefined> {
    const clean = phone.replace(/\D/g, '').slice(-10);
    const all = await this.getUsers();
    return all.find((u) => u.phone && u.phone.replace(/\D/g, '').slice(-10) === clean);
  },

  async addUser(user: LocalUser): Promise<void> {
    const { password: _omit, ...safe } = user;
    if (!hasFirebaseAuth()) {
      localDb.addUser(user);
      return;
    }
    await setDoc(doc(firestoreDb, 'users', sanitizeId(user.id)), safe);
  },

  async toggleUserStatus(id: string): Promise<void> {
    if (!hasFirebaseAuth()) return;
    const ref = doc(firestoreDb, 'users', sanitizeId(id));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const curr = snap.data().status;
      await updateDoc(ref, { status: curr === 'active' ? 'inactive' : 'active' });
    }
  },

  async deleteUser(id: string): Promise<void> {
    if (!hasFirebaseAuth()) return;
    await deleteDoc(doc(firestoreDb, 'users', sanitizeId(id)));
  },

  // Patients
  async getPatients(): Promise<LocalPatient[]> {
    if (!hasFirebaseAuth()) return localDb.getPatients();
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'patients'));
      return snap.docs.map((d) => d.data() as LocalPatient);
    } catch {
      return localDb.getPatients();
    }
  },

  async findPatientById(id: string): Promise<LocalPatient | undefined> {
    if (!hasFirebaseAuth()) return localDb.findPatientById(id);
    try {
      await ensureSeeded();
      const safeId = sanitizeId(id);
      const direct = await getDoc(doc(firestoreDb, 'patients', safeId));
      if (direct.exists()) return direct.data() as LocalPatient;
      const q = query(collection(firestoreDb, 'patients'), where('userId', '==', safeId));
      const snap = await getDocs(q);
      return snap.docs[0]?.data() as LocalPatient | undefined;
    } catch {
      return localDb.findPatientById(id);
    }
  },

  async findPatientByPhone(phone: string): Promise<LocalPatient | undefined> {
    const clean = phone.replace(/\D/g, '').slice(-10);
    const all = await this.getPatients();
    return all.find((p) => p.phone.replace(/\D/g, '').slice(-10) === clean);
  },

  async addPatient(patient: LocalPatient): Promise<void> {
    localDb.addPatient(patient);
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'patients', sanitizeId(patient.id)), patient);
  },

  // Doctors
  async getDoctors(): Promise<LocalDoctor[]> {
    if (!hasFirebaseAuth()) return localDb.getDoctors();
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'doctors'));
      return snap.docs.map((d) => d.data() as LocalDoctor);
    } catch {
      return localDb.getDoctors();
    }
  },

  async findDoctorByUserId(userId: string): Promise<LocalDoctor | undefined> {
    const all = await this.getDoctors();
    return all.find((d) => d.userId === userId);
  },

  async setDoctorAvailability(userId: string, isAvailable: boolean): Promise<void> {
    if (!hasFirebaseAuth()) return;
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
    if (!hasFirebaseAuth()) return localDb.getHospitals();
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'hospitals'));
      return snap.docs.map((d) => d.data() as LocalHospital);
    } catch {
      return localDb.getHospitals();
    }
  },

  async addHospital(hosp: LocalHospital): Promise<void> {
    localDb.addHospital(hosp);
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'hospitals', sanitizeId(hosp.id)), hosp);
  },

  async toggleHospitalStatus(id: string): Promise<void> {
    localDb.toggleHospitalStatus(id);
    if (!hasFirebaseAuth()) return;
    const ref = doc(firestoreDb, 'hospitals', sanitizeId(id));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const curr = snap.data().status;
      await updateDoc(ref, { status: curr === 'active' ? 'inactive' : 'active' });
    }
  },

  async deleteHospital(id: string): Promise<void> {
    if (!hasFirebaseAuth()) return;
    await deleteDoc(doc(firestoreDb, 'hospitals', sanitizeId(id)));
  },

  // Queue
  async getQueue(): Promise<LocalQueueEntry[]> {
    if (!hasFirebaseAuth()) return localDb.getQueue();
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'queue'));
      const list = snap.docs.map((d) => d.data() as LocalQueueEntry);
      return list.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
    } catch {
      return localDb.getQueue();
    }
  },

  async addQueueEntry(entry: LocalQueueEntry): Promise<LocalQueueEntry> {
    localDb.addQueueEntry(entry);
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'queue', sanitizeId(entry.id)), entry);
    }
    return entry;
  },

  async updateQueueStatus(id: string, status: LocalQueueEntry['status']): Promise<void> {
    localDb.updateQueueStatus(id, status);
    if (!hasFirebaseAuth()) return;
    await updateDoc(doc(firestoreDb, 'queue', sanitizeId(id)), { status });
  },

  // Records
  async getRecords(patientId?: string): Promise<LocalRecord[]> {
    if (!hasFirebaseAuth()) return localDb.getRecords(patientId);
    try {
      await ensureSeeded();
      const q = patientId
        ? query(collection(firestoreDb, 'records'), where('patientId', '==', patientId))
        : collection(firestoreDb, 'records');
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as LocalRecord);
      return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } catch {
      return localDb.getRecords(patientId);
    }
  },

  async addRecord(record: LocalRecord): Promise<void> {
    localDb.addRecord(record);
    await firebaseAuth.authStateReady();
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'records', sanitizeId(record.id)), record);
  },

  // Prescriptions
  async getPrescriptions(patientId?: string): Promise<LocalPrescription[]> {
    if (!hasFirebaseAuth()) return localDb.getPrescriptions(patientId);
    try {
      await ensureSeeded();
      const q = patientId
        ? query(collection(firestoreDb, 'prescriptions'), where('patientId', '==', patientId))
        : collection(firestoreDb, 'prescriptions');
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as LocalPrescription);
      return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } catch {
      return localDb.getPrescriptions(patientId);
    }
  },

  async addPrescription(rx: LocalPrescription): Promise<void> {
    localDb.addPrescription(rx);
    await firebaseAuth.authStateReady();
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'prescriptions', sanitizeId(rx.id)), rx);
  },

  // Consultations & Messages
  async getConsultations(): Promise<any[]> {
    if (!hasFirebaseAuth()) return localDb.getConsultations();
    try {
      const snap = await getDocs(collection(firestoreDb, 'consultations'));
      return snap.docs.map((d) => d.data());
    } catch {
      return localDb.getConsultations();
    }
  },

  async addConsultation(c: any): Promise<any> {
    localDb.addConsultation(c);
    await firebaseAuth.authStateReady();
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'consultations', sanitizeId(c.id)), c);
    }
    return c;
  },

  async updateConsultationStatus(id: string, status: string, extra?: Record<string, any>): Promise<void> {
    await firebaseAuth.authStateReady();
    if (!hasFirebaseAuth()) return;
    await updateDoc(doc(firestoreDb, 'consultations', sanitizeId(id)), { status, ...(extra || {}) });
  },

  async getMessages(consultationId: string): Promise<any[]> {
    if (!hasFirebaseAuth()) return localDb.getMessages(consultationId);
    try {
      const q = query(
        collection(firestoreDb, 'consultation_messages'),
        where('consultationId', '==', consultationId)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data());
      return list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    } catch {
      return localDb.getMessages(consultationId);
    }
  },

  async addMessage(msg: any): Promise<any> {
    localDb.addMessage(msg);
    await firebaseAuth.authStateReady();
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'consultation_messages', sanitizeId(msg.id)), msg);
    }
    return msg;
  },

  subscribeDoctorWaitingCalls(
    doctorId: string,
    onUpdate: (calls: any[]) => void,
    doctorEmail?: string | null
  ): () => void {
    let unsubSnapshot: (() => void) | null = null;
    const normEmail = doctorEmail?.trim().toLowerCase();

    const unsubAuth = firebaseAuth.onAuthStateChanged((fbUser) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }
      if (!fbUser) {
        onUpdate([]);
        return;
      }

      const q = query(
        collection(firestoreDb, 'consultations'),
        where('status', 'in', ['requested', 'in_progress'])
      );
      unsubSnapshot = onSnapshot(
        q,
        (snap) => {
          const now = Date.now();
          const maxAgeMs = 15 * 60 * 1000; // 15 minutes
          const all = snap.docs
            .map((d) => d.data())
            .filter((c: any) => {
              const createdMs = Date.parse(c.createdAt || '');
              if (!Number.isFinite(createdMs) || now - createdMs > maxAgeMs) {
                return false;
              }
              if (!doctorId && !normEmail) return true;
              const matchId = c.doctorId === doctorId || c.doctorUserId === doctorId;
              const matchEmail = normEmail && c.doctorEmail?.toLowerCase() === normEmail;
              return matchId || matchEmail;
            })
            .sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          onUpdate(all);
        },
        () => onUpdate([])
      );
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  },

  subscribeConsultation(consultationId: string, onUpdate: (data: any) => void): () => void {
    let unsubSnapshot: (() => void) | null = null;
    const unsubAuth = firebaseAuth.onAuthStateChanged((fbUser) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }
      if (!fbUser) return;
      const ref = doc(firestoreDb, 'consultations', sanitizeId(consultationId));
      unsubSnapshot = onSnapshot(
        ref,
        (snap) => {
          if (snap.exists()) onUpdate(snap.data());
        },
        () => {}
      );
    });
    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  },

  async updateConsultationSignal(consultationId: string, patch: Record<string, any>): Promise<void> {
    await firebaseAuth.authStateReady();
    if (!hasFirebaseAuth()) return;
    const ref = doc(firestoreDb, 'consultations', sanitizeId(consultationId));
    await setDoc(ref, patch, { merge: true });
  },

  async addIceCandidate(
    consultationId: string,
    role: 'patient' | 'doctor',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    await firebaseAuth.authStateReady();
    if (!hasFirebaseAuth()) return;
    const subCol = role === 'patient' ? 'callerCandidates' : 'calleeCandidates';
    await addDoc(
      collection(firestoreDb, 'consultations', sanitizeId(consultationId), subCol),
      JSON.parse(JSON.stringify(candidate))
    );
  },

  subscribeIceCandidates(
    consultationId: string,
    role: 'patient' | 'doctor',
    onCandidate: (cand: RTCIceCandidateInit) => void
  ): () => void {
    let unsubSnapshot: (() => void) | null = null;
    const remoteSubCol = role === 'patient' ? 'calleeCandidates' : 'callerCandidates';

    const unsubAuth = firebaseAuth.onAuthStateChanged((fbUser) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }
      if (!fbUser) return;
      unsubSnapshot = onSnapshot(
        collection(firestoreDb, 'consultations', sanitizeId(consultationId), remoteSubCol),
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              onCandidate(change.doc.data() as RTCIceCandidateInit);
            }
          });
        },
        () => {}
      );
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  },

  subscribeConsultationMessages(consultationId: string, onMessages: (msgs: any[]) => void): () => void {
    let unsubSnapshot: (() => void) | null = null;

    const unsubAuth = firebaseAuth.onAuthStateChanged((fbUser) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }
      if (!fbUser) return;
      const q = query(
        collection(firestoreDb, 'consultation_messages'),
        where('consultationId', '==', consultationId)
      );
      unsubSnapshot = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data())
            .sort((a: any, b: any) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          onMessages(list);
        },
        () => {}
      );
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  },
};
