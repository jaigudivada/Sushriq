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
  runTransaction,
} from 'firebase/firestore';
import {
  DUPLICATE_PATIENT_ERROR,
  normalizeAbha,
  normalizePhone10,
  isAbhaLike,
  generateUniqueAbha,
  generateUniqueOpNumber,
} from './patientIdentity';
import { signInAnonymously } from 'firebase/auth';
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
import {
  BloodDonorProfile,
  BloodRequestRecord,
  SEED_BLOOD_DONORS,
} from './bloodBankData';
import { AmbulanceBookingRecord, AmbulanceUnit, AMBULANCE_FLEET } from './ambulanceData';

let seedPromise: Promise<void> | null = null;
let patientRegisterMutex: Promise<void> = Promise.resolve();

/**
 * Sanitizes document IDs to prevent path traversal ('/') or empty segment errors.
 */
function sanitizeId(raw: string): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'invalid_id';
}

function hasFirebaseAuth(): boolean {
  return Boolean(firebaseAuth.currentUser);
}

let authReadyPromise: Promise<boolean> | null = null;
async function ensureFirebaseAuth(): Promise<boolean> {
  if (firebaseAuth.currentUser) return true;
  if (!authReadyPromise) {
    authReadyPromise = (async () => {
      try {
        if (typeof (firebaseAuth as any).authStateReady === 'function') {
          await (firebaseAuth as any).authStateReady();
        }
        if (!firebaseAuth.currentUser && localDb.getSession()?.user) {
          await signInAnonymously(firebaseAuth).catch(() => {});
        }
      } catch {
        // ignore
      } finally {
        authReadyPromise = null;
      }
      return Boolean(firebaseAuth.currentUser);
    })();
  }
  return authReadyPromise;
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
    localDb.addUser(user);
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'users', sanitizeId(user.id)), safe);
  },

  async updateUser(id: string, patch: Partial<LocalUser>): Promise<void> {
    const users = localDb.getUsers();
    const existing = users.find((u) => u.id === id);
    if (existing) {
      localDb.addUser({ ...existing, ...patch });
    }
    if (!hasFirebaseAuth()) return;
    const { password: _omit, ...safePatch } = patch as any;
    await setDoc(doc(firestoreDb, 'users', sanitizeId(id)), safePatch, { merge: true }).catch(() => {});
  },

  async toggleUserStatus(id: string): Promise<void> {
    const users = localDb.getUsers();
    const localMatch = users.find((u) => u.id === id);
    if (localMatch) {
      localDb.addUser({ ...localMatch, status: localMatch.status === 'active' ? 'inactive' : 'active' });
    }
    if (!hasFirebaseAuth()) return;
    const ref = doc(firestoreDb, 'users', sanitizeId(id));
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const curr = snap.data().status;
      await updateDoc(ref, { status: curr === 'active' ? 'inactive' : 'active' });
    }
  },

  async deleteUser(id: string): Promise<void> {
    const users = localDb.getUsers().filter((u) => u.id !== id);
    try {
      const raw = localStorage.getItem('sushriq_local_db_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.users = users;
        localStorage.setItem('sushriq_local_db_v1', JSON.stringify(parsed));
      }
    } catch {
      // ignore
    }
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

  async getPatientsStrict(): Promise<LocalPatient[]> {
    const authed = await ensureFirebaseAuth();
    if (!authed) {
      throw new Error('Unable to connect to the patient database. Please check your connection and retry.');
    }
    await ensureSeeded();
    const snap = await getDocs(collection(firestoreDb, 'patients'));
    return snap.docs.map((d) => d.data() as LocalPatient);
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
    const clean = normalizePhone10(phone);
    if (!clean) return undefined;
    const all = await this.getPatients();
    return all.find((p) => normalizePhone10(p.phone) === clean);
  },

  async findPatientByAbha(abha: string): Promise<LocalPatient | undefined> {
    const norm = normalizeAbha(abha);
    if (!norm) return undefined;
    const all = await this.getPatients();
    return all.find((p) => normalizeAbha(p.universalHealthId || (p as any).universal_health_id || '') === norm);
  },

  async addPatient(patient: LocalPatient): Promise<void> {
    localDb.addPatient(patient);
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'patients', sanitizeId(patient.id)), patient);
  },

  async registerPatientAtomic(
    user: LocalUser,
    patientInput: Omit<LocalPatient, 'universalHealthId'> & { universalHealthId?: string }
  ): Promise<LocalPatient> {
    const phone10 = normalizePhone10(patientInput.phone);
    if (!phone10 || isAbhaLike(patientInput.phone)) {
      throw { code: 'INVALID_PHONE', message: 'Please enter a valid 10-digit mobile number (not an ABHA ID).' };
    }

    const authed = await ensureFirebaseAuth();
    const runExclusive = async (): Promise<LocalPatient> => {
      const existingPatients = authed
        ? (await getDocs(collection(firestoreDb, 'patients'))).docs.map((d) => d.data() as LocalPatient)
        : localDb.getPatients();

      const phoneConflict = existingPatients.find((p) => normalizePhone10(p.phone) === phone10);
      if (phoneConflict) {
        throw { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR };
      }

      const existingAbhas = new Set(
        existingPatients
          .map((p) => normalizeAbha(p.universalHealthId || (p as any).universal_health_id || ''))
          .filter(Boolean)
      );

      let finalAbha = String(patientInput.universalHealthId || '').trim();
      if (finalAbha) {
        const normAbha = normalizeAbha(finalAbha);
        if (existingAbhas.has(normAbha)) {
          throw { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR };
        }
      } else {
        finalAbha = generateUniqueAbha(existingAbhas);
      }

      const finalPatient: LocalPatient = {
        ...patientInput,
        universalHealthId: finalAbha,
      };
      const normFinalAbha = normalizeAbha(finalAbha);
      const safePatId = sanitizeId(finalPatient.id);

      if (authed) {
        try {
          await runTransaction(firestoreDb, async (tx) => {
            const phoneKeyRef = doc(firestoreDb, 'unique_patient_keys', `phone_${phone10}`);
            const abhaKeyRef = doc(firestoreDb, 'unique_patient_keys', `abha_${sanitizeId(normFinalAbha)}`);
            const [phoneKeySnap, abhaKeySnap] = await Promise.all([
              tx.get(phoneKeyRef),
              tx.get(abhaKeyRef),
            ]);
            if (phoneKeySnap.exists() || abhaKeySnap.exists()) {
              throw { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR };
            }
            const { password: _omit, ...safeUser } = user;
            tx.set(phoneKeyRef, { patientId: safePatId, type: 'phone', key: phone10 });
            tx.set(abhaKeyRef, { patientId: safePatId, type: 'abha', key: normFinalAbha });
            tx.set(doc(firestoreDb, 'users', sanitizeId(user.id)), safeUser);
            tx.set(doc(firestoreDb, 'patients', safePatId), finalPatient);
          });
        } catch (txErr: any) {
          if (txErr?.code === 'DUPLICATE_PATIENT') throw txErr;
          // If unique_patient_keys rules are not deployed yet, verify freshness and write inside mutex
          const recheckSnap = await getDocs(collection(firestoreDb, 'patients'));
          const recheck = recheckSnap.docs.map((d) => d.data() as LocalPatient);
          if (
            recheck.some((p) => normalizePhone10(p.phone) === phone10) ||
            recheck.some((p) => normalizeAbha(p.universalHealthId || (p as any).universal_health_id || '') === normFinalAbha)
          ) {
            throw { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR };
          }
          const { password: _omit, ...safeUser } = user;
          await setDoc(doc(firestoreDb, 'users', sanitizeId(user.id)), safeUser);
          await setDoc(doc(firestoreDb, 'patients', safePatId), finalPatient);
        }
      }

      localDb.addUser(user);
      localDb.addPatient(finalPatient);
      return finalPatient;
    };

    // Serialize simultaneous client-side submissions within the same tab
    const prevLock = patientRegisterMutex;
    let release!: () => void;
    patientRegisterMutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prevLock;
    try {
      return await runExclusive();
    } finally {
      release();
    }
  },

  async assertUniquePatientPhone(phone: string, excludePatientId?: string): Promise<void> {
    const clean = normalizePhone10(phone);
    if (!clean || isAbhaLike(phone)) {
      throw { code: 'INVALID_PHONE', message: 'Please enter a valid 10-digit mobile number.' };
    }
    const all = await this.getPatients();
    const conflict = all.find(
      (p) =>
        p.id !== excludePatientId &&
        p.userId !== excludePatientId &&
        normalizePhone10(p.phone) === clean
    );
    if (conflict) {
      throw { code: 'DUPLICATE_PATIENT', message: DUPLICATE_PATIENT_ERROR };
    }
  },

  // Doctors
  async ensureDoctorProfileForUser(
    user: LocalUser,
    overrides?: Partial<LocalDoctor>
  ): Promise<LocalDoctor> {
    const hospitals = await this.getHospitals();
    const hosp = hospitals.find((h) => h.id === user.hospitalId);
    const created: LocalDoctor = {
      id: `doc-${user.id}`,
      userId: user.id,
      email: user.email || '',
      hospitalId: user.hospitalId || '',
      name: user.name,
      specialty: 'General Medicine',
      qualifications: 'MBBS, MD',
      hospitalAffiliation: hosp?.name || 'Sushriq Partner Hospital',
      city: user.city || hosp?.city || 'Hyderabad',
      yearsExp: 5,
      consultFee: 800,
      teleEnabled: true,
      isAvailable: true,
      isOnline: true,
      bio: `Consultant physician at ${hosp?.name || 'Sushriq Partner Hospital'}.`,
      ...overrides,
    };
    await this.addDoctor(created);
    return created;
  },

  async mergeMissingDoctorUsers(docs: LocalDoctor[]): Promise<LocalDoctor[]> {
    try {
      const users = await this.getUsers();
      const doctorUsers = users.filter((u) => u.role === 'doctor' && u.status !== 'inactive');
      const existingByUserId = new Set(docs.map((d) => d.userId));
      const existingByName = new Set(docs.map((d) => d.name.trim().toLowerCase()));
      const missing = doctorUsers.filter(
        (u) => !existingByUserId.has(u.id) && !existingByName.has(u.name.trim().toLowerCase())
      );
      if (missing.length === 0) return docs;
      const createdList = await Promise.all(missing.map((u) => this.ensureDoctorProfileForUser(u)));
      return [...docs, ...createdList];
    } catch {
      return docs;
    }
  },

  async getDoctors(): Promise<LocalDoctor[]> {
    if (!hasFirebaseAuth()) return this.mergeMissingDoctorUsers(localDb.getDoctors());
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'doctors'));
      const docs = snap.docs.map((d) => d.data() as LocalDoctor);
      const merged = await this.mergeMissingDoctorUsers(docs);
      localDb.saveDoctors(merged);
      return merged;
    } catch {
      return this.mergeMissingDoctorUsers(localDb.getDoctors());
    }
  },

  async findDoctorByUserId(userId: string): Promise<LocalDoctor | undefined> {
    const all = await this.getDoctors();
    return all.find((d) => d.userId === userId);
  },

  async addDoctor(doctor: LocalDoctor): Promise<void> {
    localDb.addDoctor(doctor);
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'doctors', sanitizeId(doctor.id)), doctor, { merge: true });
  },

  subscribeDoctors(callback: (doctors: LocalDoctor[]) => void): () => void {
    if (!hasFirebaseAuth()) {
      this.mergeMissingDoctorUsers(localDb.getDoctors()).then(callback);
      return () => {};
    }
    return onSnapshot(
      collection(firestoreDb, 'doctors'),
      async (snap) => {
        const list = snap.docs.map((d) => d.data() as LocalDoctor);
        const base = list.length > 0 ? list : localDb.getDoctors();
        const merged = await this.mergeMissingDoctorUsers(base);
        localDb.saveDoctors(merged);
        callback(merged);
      },
      async () => {
        callback(await this.mergeMissingDoctorUsers(localDb.getDoctors()));
      }
    );
  },

  async setDoctorAvailability(userId: string, isAvailable: boolean): Promise<void> {
    const docs = await this.getDoctors();
    let docMeta = docs.find((d) => d.userId === userId);
    if (!docMeta) {
      const users = await this.getUsers();
      const user = users.find((u) => u.id === userId);
      if (user) {
        docMeta = docs.find((d) => d.name.trim().toLowerCase() === user.name.trim().toLowerCase());
        if (!docMeta && user.role === 'doctor') {
          await this.ensureDoctorProfileForUser(user, { isAvailable, isOnline: isAvailable });
          return;
        }
      }
    }
    if (docMeta) {
      await this.addDoctor({ ...docMeta, isAvailable, isOnline: isAvailable });
    }
  },

  async setDoctorConsultFee(userId: string, consultFee: number): Promise<void> {
    const docs = await this.getDoctors();
    let docMeta = docs.find((d) => d.userId === userId);
    if (!docMeta) {
      const users = await this.getUsers();
      const user = users.find((u) => u.id === userId);
      if (user) {
        docMeta = docs.find((d) => d.name.trim().toLowerCase() === user.name.trim().toLowerCase());
        if (!docMeta && user.role === 'doctor') {
          await this.ensureDoctorProfileForUser(user, { consultFee });
          return;
        }
      }
    }
    if (docMeta) {
      await this.addDoctor({ ...docMeta, consultFee });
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
    const repairDuplicateOpNumbers = (list: LocalQueueEntry[], syncFirestore: boolean): LocalQueueEntry[] => {
      // Process oldest-first so the earliest visit keeps its original OP number
      const chronological = [...list].sort((a, b) =>
        (a.registeredAt || a.checkedInAt || '').localeCompare(b.registeredAt || b.checkedInAt || '')
      );
      const seen = new Set<string>();
      const allUsed = new Set<string>(
        chronological.map((q) => (q.opNumber || '').trim().toUpperCase()).filter(Boolean)
      );

      for (const entry of chronological) {
        const current = (entry.opNumber || '').trim().toUpperCase();
        if (!current || seen.has(current)) {
          const newOp = generateUniqueOpNumber(allUsed);
          allUsed.add(newOp.toUpperCase());
          seen.add(newOp.toUpperCase());
          entry.opNumber = newOp;
          localDb.updateQueueOpNumber(entry.id, newOp);
          if (syncFirestore && hasFirebaseAuth()) {
            updateDoc(doc(firestoreDb, 'queue', sanitizeId(entry.id)), { opNumber: newOp }).catch(() => {});
          }
        } else {
          seen.add(current);
        }
      }

      return chronological.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
    };

    if (!hasFirebaseAuth()) return repairDuplicateOpNumbers(localDb.getQueue(), false);
    try {
      await ensureSeeded();
      const snap = await getDocs(collection(firestoreDb, 'queue'));
      const list = snap.docs.map((d) => d.data() as LocalQueueEntry);
      return repairDuplicateOpNumbers(list, true);
    } catch {
      return repairDuplicateOpNumbers(localDb.getQueue(), false);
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
    const localList = localDb.getRecords(patientId);
    const authed = await ensureFirebaseAuth();
    if (!authed) return localList;
    try {
      await ensureSeeded();
      const q = patientId
        ? query(collection(firestoreDb, 'records'), where('patientId', '==', patientId))
        : collection(firestoreDb, 'records');
      const snap = await getDocs(q);
      const cloudList = snap.docs.map((d) => d.data() as LocalRecord);

      // Merge any locally-stored records not yet present in Firestore
      const mergedMap = new Map<string, LocalRecord>();
      for (const r of localList) {
        if (r?.id) mergedMap.set(r.id, r);
      }
      for (const r of cloudList) {
        if (r?.id) mergedMap.set(r.id, r);
      }
      return Array.from(mergedMap.values()).sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      );
    } catch {
      return localList;
    }
  },

  async addRecord(record: LocalRecord): Promise<void> {
    localDb.addRecord(record);
    const authed = await ensureFirebaseAuth();
    if (!authed) {
      throw new Error('Not authenticated with database. Please sign in and try uploading again.');
    }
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

  async getConsultationById(id: string): Promise<any | null> {
    await ensureFirebaseAuth();
    if (hasFirebaseAuth()) {
      try {
        const snap = await getDoc(doc(firestoreDb, 'consultations', sanitizeId(id)));
        if (snap.exists()) {
          const data = snap.data();
          localDb.addConsultation(data);
          return data;
        }
      } catch {
        // fall through to localDb
      }
    }
    return localDb.getConsultations().find((item) => item.id === id) || null;
  },

  async addConsultation(c: any): Promise<any> {
    localDb.addConsultation(c);
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'consultations', sanitizeId(c.id)), c);
    }
    return c;
  },

  async updateConsultationStatus(id: string, status: string, extra?: Record<string, any>): Promise<void> {
    const patch = { status, ...(extra || {}) };
    localDb.updateConsultation(id, patch);
    await ensureFirebaseAuth();
    if (!hasFirebaseAuth()) return;
    await updateDoc(doc(firestoreDb, 'consultations', sanitizeId(id)), patch);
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
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'consultation_messages', sanitizeId(msg.id)), msg);
    }
    return msg;
  },

  subscribeDoctorWaitingCalls(
    doctorId: string,
    onUpdate: (calls: any[]) => void,
    doctorEmail?: string | null,
    doctorMetaId?: string | null
  ): () => void {
    let unsubSnapshot: (() => void) | null = null;
    const normEmail = doctorEmail?.trim().toLowerCase() || '';
    const normMetaId = doctorMetaId?.trim() || '';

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
        where('status', 'in', ['requested', 'in_queue', 'in_progress', 'accepted'])
      );
      unsubSnapshot = onSnapshot(
        q,
        (snap) => {
          const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
          const all = snap.docs
            .map((d) => d.data())
            .filter((c: any) => {
              const createdMs = Date.parse(c.createdAt || '');
              if (!Number.isFinite(createdMs) || createdMs < tenMinutesAgo) return false;
              if (!doctorId && !normEmail && !normMetaId) return false;
              const matchId = Boolean(
                doctorId &&
                  (c.doctorId === doctorId ||
                    c.doctorUserId === doctorId ||
                    c.doctorMetaId === doctorId)
              );
              const matchMetaId = Boolean(
                normMetaId &&
                  (c.doctorMetaId === normMetaId || c.doctorId === normMetaId)
              );
              const matchEmail = Boolean(
                normEmail && c.doctorEmail?.trim().toLowerCase() === normEmail
              );
              return matchId || matchMetaId || matchEmail;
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
    await firebaseAuth.authStateReady().catch(() => {});
    if (!hasFirebaseAuth()) return;
    const ref = doc(firestoreDb, 'consultations', sanitizeId(consultationId));
    await setDoc(ref, patch, { merge: true });
  },

  async addIceCandidate(
    consultationId: string,
    role: 'patient' | 'doctor',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    await firebaseAuth.authStateReady().catch(() => {});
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

  // -------------------------------------------------------------
  // BLOOD BANK: Donors & Requests (Firestore + LocalStorage sync)
  // -------------------------------------------------------------
  async getBloodDonors(): Promise<BloodDonorProfile[]> {
    const localKey = 'sushriq_blood_donors_v1';
    const readLocal = (): BloodDonorProfile[] => {
      try {
        const raw = localStorage.getItem(localKey);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return SEED_BLOOD_DONORS;
    };

    const mergeWithPatients = async (base: BloodDonorProfile[]): Promise<BloodDonorProfile[]> => {
      try {
        const patients = await this.getPatients();
        const existingUserIds = new Set(base.map((d) => d.userId));
        const derivedFromPatients: BloodDonorProfile[] = patients
          .filter((p) => p.name && p.name !== 'Demo Patient' && p.bloodGroup && !existingUserIds.has(p.userId || p.id))
          .map((p) => ({
            id: `donor-${p.id}`,
            userId: p.userId || p.id,
            name: p.name,
            bloodGroup: (p.bloodGroup as any) || 'O+',
            city: '',
            phone: p.phone || '',
            isAvailable: true,
            updatedAt: '2026-12-01T00:00:00.000Z',
          }));
        return [...base, ...derivedFromPatients];
      } catch {
        return base;
      }
    };

    if (!hasFirebaseAuth()) {
      return mergeWithPatients(readLocal());
    }

    try {
      const snap = await getDocs(collection(firestoreDb, 'blood_donors'));
      if (snap.empty) {
        await Promise.all(
          SEED_BLOOD_DONORS.map((d) =>
            setDoc(doc(firestoreDb, 'blood_donors', sanitizeId(d.id)), d).catch(() => {})
          )
        );
        localStorage.setItem(localKey, JSON.stringify(SEED_BLOOD_DONORS));
        return mergeWithPatients(SEED_BLOOD_DONORS);
      }
      const list = snap.docs.map((d) => d.data() as BloodDonorProfile);
      localStorage.setItem(localKey, JSON.stringify(list));
      return mergeWithPatients(list);
    } catch {
      return mergeWithPatients(readLocal());
    }
  },

  async upsertBloodDonor(donor: BloodDonorProfile): Promise<void> {
    const localKey = 'sushriq_blood_donors_v1';
    try {
      const raw = localStorage.getItem(localKey);
      const list: BloodDonorProfile[] = raw ? JSON.parse(raw) : [...SEED_BLOOD_DONORS];
      const idx = list.findIndex((d) => d.id === donor.id || d.userId === donor.userId);
      if (idx >= 0) list[idx] = donor;
      else list.unshift(donor);
      localStorage.setItem(localKey, JSON.stringify(list));
    } catch {
      // ignore
    }
    if (!hasFirebaseAuth()) return;
    await setDoc(doc(firestoreDb, 'blood_donors', sanitizeId(donor.id)), donor).catch(() => {});
  },

  async getBloodRequests(): Promise<BloodRequestRecord[]> {
    const localKey = 'sushriq_blood_requests_v1';
    const readLocal = (): BloodRequestRecord[] => {
      try {
        const raw = localStorage.getItem(localKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    if (!hasFirebaseAuth()) {
      return readLocal();
    }

    try {
      const snap = await getDocs(collection(firestoreDb, 'blood_requests'));
      const list = snap.docs
        .map((d) => d.data() as BloodRequestRecord)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      localStorage.setItem(localKey, JSON.stringify(list));
      return list;
    } catch {
      return readLocal();
    }
  },

  async createBloodRequest(req: BloodRequestRecord): Promise<BloodRequestRecord> {
    const localKey = 'sushriq_blood_requests_v1';
    try {
      const raw = localStorage.getItem(localKey);
      const list: BloodRequestRecord[] = raw ? JSON.parse(raw) : [];
      list.unshift(req);
      localStorage.setItem(localKey, JSON.stringify(list));
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'blood_requests', sanitizeId(req.id)), req).catch(() => {});
    }
    return req;
  },

  async updateBloodRequestStatus(
    id: string,
    status: 'pending' | 'accepted' | 'fulfilled' | 'declined',
    donorPhone?: string
  ): Promise<void> {
    const localKey = 'sushriq_blood_requests_v1';
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) {
        const list: BloodRequestRecord[] = JSON.parse(raw);
        const item = list.find((r) => r.id === id);
        if (item) {
          item.status = status;
          if (donorPhone) item.donorPhone = donorPhone;
          localStorage.setItem(localKey, JSON.stringify(list));
        }
      }
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await updateDoc(doc(firestoreDb, 'blood_requests', sanitizeId(id)), {
        status,
        ...(donorPhone ? { donorPhone } : {}),
      }).catch(() => {});
    }
  },

  // -------------------------------------------------------------
  // AMBULANCE SERVICES: Dispatch Bookings (Firestore + LocalStorage)
  // -------------------------------------------------------------
  async getAmbulanceRequests(): Promise<AmbulanceBookingRecord[]> {
    const localKey = 'sushriq_ambulance_requests_v1';
    const readLocal = (): AmbulanceBookingRecord[] => {
      try {
        const raw = localStorage.getItem(localKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    if (!hasFirebaseAuth()) {
      return readLocal();
    }

    try {
      const snap = await getDocs(collection(firestoreDb, 'ambulance_requests'));
      const list = snap.docs
        .map((d) => d.data() as AmbulanceBookingRecord)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      localStorage.setItem(localKey, JSON.stringify(list));
      return list;
    } catch {
      return readLocal();
    }
  },

  async createAmbulanceRequest(booking: AmbulanceBookingRecord): Promise<AmbulanceBookingRecord> {
    const localKey = 'sushriq_ambulance_requests_v1';
    try {
      const raw = localStorage.getItem(localKey);
      const list: AmbulanceBookingRecord[] = raw ? JSON.parse(raw) : [];
      list.unshift(booking);
      localStorage.setItem(localKey, JSON.stringify(list));
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'ambulance_requests', sanitizeId(booking.id)), booking).catch(() => {});
    }
    return booking;
  },

  async updateAmbulanceRequestStatus(
    id: string,
    status: 'dispatched' | 'en_route' | 'completed' | 'cancelled'
  ): Promise<void> {
    const localKey = 'sushriq_ambulance_requests_v1';
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) {
        const list: AmbulanceBookingRecord[] = JSON.parse(raw);
        const item = list.find((r) => r.id === id);
        if (item) {
          item.status = status;
          localStorage.setItem(localKey, JSON.stringify(list));
        }
      }
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await updateDoc(doc(firestoreDb, 'ambulance_requests', sanitizeId(id)), { status }).catch(() => {});
    }
  },

  async getAmbulanceUnits(): Promise<AmbulanceUnit[]> {
    const localKey = 'sushriq_ambulance_units_v1';
    const readLocal = (): AmbulanceUnit[] => {
      try {
        const raw = localStorage.getItem(localKey);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return AMBULANCE_FLEET;
    };

    if (!hasFirebaseAuth()) {
      return readLocal();
    }

    try {
      const snap = await getDocs(collection(firestoreDb, 'ambulance_units'));
      if (snap.empty) {
        await Promise.all(
          AMBULANCE_FLEET.map((u) =>
            setDoc(doc(firestoreDb, 'ambulance_units', sanitizeId(u.id)), u).catch(() => {})
          )
        );
        localStorage.setItem(localKey, JSON.stringify(AMBULANCE_FLEET));
        return AMBULANCE_FLEET;
      }
      const list = snap.docs.map((d) => d.data() as AmbulanceUnit);
      localStorage.setItem(localKey, JSON.stringify(list));
      return list;
    } catch {
      return readLocal();
    }
  },

  async upsertAmbulanceUnit(unit: AmbulanceUnit): Promise<void> {
    const localKey = 'sushriq_ambulance_units_v1';
    try {
      const raw = localStorage.getItem(localKey);
      const list: AmbulanceUnit[] = raw ? JSON.parse(raw) : [...AMBULANCE_FLEET];
      const idx = list.findIndex((u) => u.id === unit.id);
      if (idx >= 0) list[idx] = unit;
      else list.unshift(unit);
      localStorage.setItem(localKey, JSON.stringify(list));
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'ambulance_units', sanitizeId(unit.id)), unit).catch(() => {});
    }
  },

  async deleteAmbulanceUnit(id: string): Promise<void> {
    const localKey = 'sushriq_ambulance_units_v1';
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) {
        const list: AmbulanceUnit[] = JSON.parse(raw).filter((u: AmbulanceUnit) => u.id !== id);
        localStorage.setItem(localKey, JSON.stringify(list));
      }
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await deleteDoc(doc(firestoreDb, 'ambulance_units', sanitizeId(id))).catch(() => {});
    }
  },

  // -------------------------------------------------------------
  // AUDIT LOG (Firestore + LocalStorage)
  // -------------------------------------------------------------
  async addAuditLog(entry: {
    actorId: string;
    actorName: string;
    actorRole: string;
    action: string;
    targetId: string;
    targetLabel: string;
    details?: string;
  }): Promise<void> {
    const record = {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ...entry,
      at: new Date().toISOString(),
    };
    const localKey = 'sushriq_audit_log_v1';
    try {
      const raw = localStorage.getItem(localKey);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(record);
      localStorage.setItem(localKey, JSON.stringify(list.slice(0, 200)));
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'audit_log', sanitizeId(record.id)), record).catch(() => {});
    }
  },

  async getAuditLogs(): Promise<any[]> {
    const localKey = 'sushriq_audit_log_v1';
    const readLocal = () => {
      try {
        const raw = localStorage.getItem(localKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };
    if (!hasFirebaseAuth()) return readLocal();
    try {
      const snap = await getDocs(collection(firestoreDb, 'audit_log'));
      const list = snap.docs
        .map((d) => d.data())
        .sort((a: any, b: any) => (b.at || '').localeCompare(a.at || ''));
      localStorage.setItem(localKey, JSON.stringify(list.slice(0, 200)));
      return list;
    } catch {
      return readLocal();
    }
  },

  // -------------------------------------------------------------
  // VIDEO CALL HISTORY (Firestore + LocalStorage)
  // -------------------------------------------------------------
  async upsertCallHistory(entry: {
    id: string;
    consultationId: string;
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    startedAt: string;
    acceptedAt?: string | null;
    endedAt?: string | null;
    durationSeconds: number;
    status: 'accepted' | 'declined' | 'missed';
    prescription?: {
      rxNumber: string;
      diagnosis: string;
      medications: Array<{ name: string; dosage: string; frequency: string; duration: string; instructions?: string }>;
      advice?: string;
      followUpDate?: string;
    } | null;
  }): Promise<void> {
    const localKey = 'sushriq_call_history_v1';
    let merged = entry;
    try {
      const raw = localStorage.getItem(localKey);
      const list: any[] = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((c) => c.id === entry.id || c.consultationId === entry.consultationId);
      if (idx >= 0) {
        merged = { ...list[idx], ...entry };
        list[idx] = merged;
      } else {
        list.unshift(merged);
      }
      localStorage.setItem(localKey, JSON.stringify(list.slice(0, 200)));
    } catch {
      // ignore
    }
    if (hasFirebaseAuth()) {
      await setDoc(doc(firestoreDb, 'call_history', sanitizeId(merged.id)), merged, { merge: true }).catch(() => {});
    }
  },

  async getCallHistory(): Promise<any[]> {
    const localKey = 'sushriq_call_history_v1';
    const readLocal = () => {
      try {
        const raw = localStorage.getItem(localKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };
    if (!hasFirebaseAuth()) return readLocal();
    try {
      const snap = await getDocs(collection(firestoreDb, 'call_history'));
      const list = snap.docs
        .map((d) => d.data())
        .sort((a: any, b: any) => (b.startedAt || '').localeCompare(a.startedAt || ''));
      localStorage.setItem(localKey, JSON.stringify(list.slice(0, 200)));
      return list;
    } catch {
      return readLocal();
    }
  },
};
