/**
 * Sushriq Client API Layer
 * - Authentication: Firebase Auth (with .demo offline fallback)
 * - Clinical & Operational Data: Cloud Firestore (synced across all devices)
 * - Medical Files (PDFs / Images): Cloudinary
 */
import { localDb, LocalUser, LocalPatient, LocalQueueEntry } from './localStorageDb';
import { cloudDb } from './firestoreDb';
import { PROCEDURE_PRICING_DATABASE, MEDICINE_PRICE_DATABASE } from './healthcareSolutionsData';
import { uploadFileToCloudinary, isAllowedMedicalFile } from './cloudinary';
import { blobStore } from './blobStore';
import { firebaseAuth } from './firebaseAuth';
import {
  formatAbhaInput,
  formatIndianPhone,
  generateUniqueOpNumber,
  isAbhaLike,
  normalizeAbha,
  normalizeLookupInput,
  normalizePhone10,
} from './patientIdentity';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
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
      if (session.user.name === 'Demo Patient') {
        localDb.clearSession();
      } else {
        return {
          status: 'authenticated' as const,
          user: session.user,
          patient: session.patient || undefined,
        };
      }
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
        await signInAnonymously(firebaseAuth).catch(() => {});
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

  async verifyOtp(phone: string, _code: string, options?: { preserveSession?: boolean }) {
    const clean = phone.replace(/\D/g, '').slice(-10);
    if (!options?.preserveSession && clean === '9876543210') {
      await signInWithEmailAndPassword(firebaseAuth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!').catch(() => {});
    }
    if (!firebaseAuth.currentUser) {
      await signInAnonymously(firebaseAuth).catch(async () => {
        await signInWithEmailAndPassword(firebaseAuth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!').catch(() => {});
      });
    }

    const patient = await cloudDb.findPatientByPhone(phone);
    const user = await cloudDb.findUserByPhone(phone);

    if (!patient || !user || patient.name === 'Demo Patient') {
      return { requiresRegistration: true, phone };
    }

    if (!options?.preserveSession) {
      localDb.setSession(user, patient);
    }
    return { user, patient: normalizePatient(patient), requiresRegistration: false };
  },

  async registerPatient(
    data: {
      phone: string;
      universalHealthId?: string;
      name: string;
      age: number;
      gender: string;
      bloodGroup: string;
      allergies?: string;
      chronicConditions?: string;
      emergencyContactName: string;
      emergencyContactPhone: string;
      emergencyContactRelation: string;
    },
    options?: { preserveSession?: boolean }
  ) {
    if (!firebaseAuth.currentUser) {
      await signInAnonymously(firebaseAuth).catch(async () => {
        await signInWithEmailAndPassword(firebaseAuth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!').catch(() => {});
      });
    }

    if (isAbhaLike(data.phone)) {
      throw {
        code: 'INVALID_PHONE',
        message: 'Please enter a valid 10-digit mobile number (not an ABHA ID).',
      };
    }
    const cleanPhone10 = normalizePhone10(data.phone);
    if (!cleanPhone10) {
      throw {
        code: 'INVALID_PHONE',
        message: 'Please enter a valid 10-digit mobile number.',
      };
    }

    const formattedPhone = formatIndianPhone(cleanPhone10);
    const providedAbha = data.universalHealthId ? formatAbhaInput(data.universalHealthId) : undefined;
    const userId = `pat-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const user: LocalUser = {
      id: userId,
      role: 'patient',
      name: data.name.trim(),
      phone: formattedPhone,
      status: 'active',
    };
    const patientInput: Omit<LocalPatient, 'universalHealthId'> & { universalHealthId?: string } = {
      id: userId,
      userId,
      name: data.name.trim(),
      phone: formattedPhone,
      ...(providedAbha ? { universalHealthId: providedAbha } : {}),
      opNumber: `OP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      age: data.age,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      allergies: data.allergies
        ? data.allergies
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((allergen) => ({ allergen, severity: 'MODERATE', reaction: 'Reported allergy' }))
        : [],
      chronicConditions: data.chronicConditions
        ? data.chronicConditions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      implantedDevices: [],
      emergencyContact: {
        name: data.emergencyContactName.trim(),
        phone: formatIndianPhone(data.emergencyContactPhone) || data.emergencyContactPhone.trim(),
        relation: data.emergencyContactRelation.trim(),
      },
    };

    const createdPatient = await cloudDb.registerPatientAtomic(user, patientInput);
    if (!options?.preserveSession) {
      localDb.setSession(user, createdPatient);
    }
    return { user, patient: normalizePatient(createdPatient) };
  },

  async logout() {
    localDb.clearSession();
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // ignore
    }
  },

  async registerAmbulanceProvider(data: {
    name: string;
    email: string;
    phone: string;
    city: string;
    password: string;
  }) {
    const cleanEmail = data.email.trim().toLowerCase();
    if (!cleanEmail || !data.password || data.password.length < 6 || !data.name.trim()) {
      throw { code: 'INVALID_INPUT', message: 'Please provide operator name, valid email, and password (min 6 chars).' };
    }

    let uid = `amb-${Date.now()}`;
    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, data.password);
      uid = cred.user.uid;
    } catch (err: any) {
      if (err?.code === 'auth/email-already-in-use') {
        throw { code: err.code, message: 'An account with this email already exists. Please sign in.' };
      }
      if (!cleanEmail.endsWith('.demo')) {
        throw { code: err?.code || 'SIGNUP_FAILED', message: err?.message || 'Registration failed.' };
      }
    }

    const user: LocalUser = {
      id: uid,
      role: 'ambulance_provider',
      name: data.name.trim(),
      email: cleanEmail,
      phone: data.phone.trim(),
      city: data.city,
      password: data.password,
      status: 'active',
    };
    await cloudDb.addUser(user);
    const { password: _hidden, ...safeUser } = user;
    localDb.setSession(safeUser);
    return { user: safeUser };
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

    if (data.role === 'doctor') {
      const hospitals = await cloudDb.getHospitals();
      const hosp = hospitals.find((h) => h.id === data.hospitalId);
      await cloudDb.addDoctor({
        id: `doc-${id}`,
        userId: id,
        email: data.email || '',
        hospitalId: data.hospitalId || '',
        name: data.name,
        specialty: data.specialty || 'General Medicine',
        qualifications: data.qualifications || 'MBBS, MD',
        hospitalAffiliation: hosp?.name || 'Sushriq Partner Hospital',
        city: hosp?.city || 'Hyderabad',
        yearsExp: 5,
        consultFee: 800,
        teleEnabled: true,
        isAvailable: true,
        isOnline: true,
        bio: `${data.specialty || 'General Medicine'} consultant at ${hosp?.name || 'Sushriq Partner Hospital'}.`,
      });
    }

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
// MAIN ADMIN FULL USER MANAGEMENT API
// -------------------------------------------------------------
export const adminUsersApi = {
  async listAll(roleFilter?: string, search?: string) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    const [users, doctors, patients] = await Promise.all([
      cloudDb.getUsers(),
      cloudDb.getDoctors(),
      cloudDb.getPatients(),
    ]);

    const q = (search || '').trim().toLowerCase();
    return users
      .filter((u) => (!roleFilter || roleFilter === 'all' ? true : u.role === roleFilter))
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      })
      .map((u) => {
        const docMeta = doctors.find((d) => d.userId === u.id);
        const patMeta = patients.find((p) => p.userId === u.id || p.id === u.id);
        return {
          ...u,
          specialty: docMeta?.specialty,
          qualifications: docMeta?.qualifications,
          opNumber: patMeta?.opNumber,
          universalHealthId: patMeta?.universalHealthId,
          bloodGroup: patMeta?.bloodGroup,
        };
      });
  },

  async createUser(data: {
    name: string;
    role: LocalUser['role'];
    email?: string;
    phone?: string;
    password?: string;
    hospitalId?: string;
    city?: string;
    bloodGroup?: string;
  }) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    if (!data.name.trim()) {
      throw { code: 'INVALID_INPUT', message: 'User name is required.' };
    }

    const id = `${data.role === 'patient' ? 'pat' : 'user'}-${Date.now()}`;
    const user: LocalUser = {
      id,
      name: data.name.trim(),
      role: data.role,
      email: data.email?.trim() || null,
      phone: data.phone?.trim() || null,
      password: data.password || 'Sushriq#Temp2026!',
      hospitalId: data.hospitalId || null,
      city: data.city || null,
      status: 'active',
      mustChangePassword: data.role !== 'patient',
    };
    await cloudDb.addUser(user);

    if (data.role === 'doctor') {
      const hospitals = await cloudDb.getHospitals();
      const hosp = hospitals.find((h) => h.id === user.hospitalId);
      await cloudDb.addDoctor({
        id: `doc-${id}`,
        userId: id,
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
      });
    }

    if (data.role === 'patient') {
      await cloudDb.addPatient({
        id,
        userId: id,
        name: user.name,
        phone: user.phone || '9000000000',
        universalHealthId: `ABHA-2026-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
        opNumber: `OP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        age: 30,
        gender: 'Other',
        bloodGroup: data.bloodGroup || 'O+',
        allergies: [],
        chronicConditions: [],
        implantedDevices: [],
        emergencyContact: { name: 'Emergency Contact', phone: user.phone || '', relation: 'Family' },
      });
    } else if (user.email && data.password) {
      try {
        const apiKey = firebaseAuth.app.options.apiKey;
        if (apiKey) {
          await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, password: data.password, returnSecureToken: false }),
          });
        }
      } catch {
        // ignore if already exists
      }
    }

    await cloudDb.addAuditLog({
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      action: 'USER_CREATED',
      targetId: user.id,
      targetLabel: `${user.name} (${user.role})`,
    });
    return user;
  },

  async updateUser(
    id: string,
    patch: { name?: string; email?: string; phone?: string; role?: LocalUser['role']; hospitalId?: string | null; city?: string | null }
  ) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    await cloudDb.updateUser(id, patch);
    await cloudDb.addAuditLog({
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      action: 'USER_UPDATED',
      targetId: id,
      targetLabel: patch.name || id,
      details: JSON.stringify(patch),
    });
    return { message: 'User updated' };
  },

  async toggleStatus(id: string, targetLabel?: string) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    if (session.user.id === id) {
      throw { code: 'SELF_ACTION_FORBIDDEN', message: 'Main Admin cannot deactivate their own account.' };
    }
    await cloudDb.toggleUserStatus(id);
    await cloudDb.addAuditLog({
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      action: 'USER_STATUS_TOGGLED',
      targetId: id,
      targetLabel: targetLabel || id,
    });
    return { message: 'User status updated' };
  },

  async resetCredentials(id: string, target: { email?: string | null; name?: string }, newTempPassword?: string) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    const tempPass = newTempPassword?.trim() || `Sushriq#${Math.floor(1000 + Math.random() * 9000)}`;
    await cloudDb.updateUser(id, { password: tempPass, mustChangePassword: true });

    let resetEmailSent = false;
    if (target.email && !target.email.endsWith('.demo')) {
      try {
        await sendPasswordResetEmail(firebaseAuth, target.email);
        resetEmailSent = true;
      } catch {
        // ignore if Firebase email not registered
      }
    }

    await cloudDb.addAuditLog({
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      action: 'CREDENTIALS_RESET',
      targetId: id,
      targetLabel: target.name || id,
      details: resetEmailSent ? 'Firebase reset email sent + temp password flagged' : 'Temporary password updated',
    });

    return {
      message: resetEmailSent
        ? `Password reset email sent to ${target.email} and temporary password updated.`
        : `Temporary password set to: ${tempPass}`,
      tempPassword: tempPass,
    };
  },

  async deleteUser(id: string, targetLabel?: string) {
    const session = localDb.getSession();
    if (!session?.user || (session.user.role !== 'main_admin' && session.user.role !== 'admin')) {
      throw { code: 'FORBIDDEN', message: 'Main Admin access required.' };
    }
    if (session.user.id === id) {
      throw { code: 'SELF_ACTION_FORBIDDEN', message: 'Main Admin cannot delete their own account.' };
    }
    await cloudDb.deleteUser(id);
    await cloudDb.addAuditLog({
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      action: 'USER_DELETED',
      targetId: id,
      targetLabel: targetLabel || id,
    });
    return { message: 'User deleted' };
  },

  async getAuditLogs() {
    return cloudDb.getAuditLogs();
  },
};

function normalizePatient(pat: LocalPatient) {
  return {
    ...pat,
    universal_health_id: pat.universalHealthId,
    op_number: pat.opNumber,
    blood_group: pat.bloodGroup,
    emergency_contact_name: pat.emergencyContact?.name,
    emergency_contact_phone: pat.emergencyContact?.phone,
    emergency_contact_relation: pat.emergencyContact?.relation,
  };
}

function normalizeQueueEntry(q: LocalQueueEntry, patients: LocalPatient[]) {
  const pat = patients.find((p) => p.id === q.patientId || p.userId === q.patientId);
  return {
    ...q,
    op_number: q.opNumber,
    patient_id: q.patientId,
    patient_name: q.patientName || pat?.name || 'Patient',
    patient_age: pat?.age ?? '—',
    patient_gender: pat?.gender ?? '—',
    patient_blood_group: pat?.bloodGroup ?? '—',
    patient_phone: pat?.phone ?? 'N/A',
    hospital_name: q.hospitalName || 'Apollo Health City',
    doctor_name: q.doctorName || 'Attending Physician',
  };
}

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
    return docs.map((d) => ({
      ...d,
      canConnect: Boolean(d.teleEnabled && d.isAvailable && d.isOnline),
      isDemo: true,
    }));
  },

  async getMe() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    const docs = await cloudDb.getDoctors();
    return (
      docs.find(
        (d) =>
          d.userId === session.user.id ||
          (session.user.name && d.name === session.user.name)
      ) || null
    );
  },

  async setAvailability(isAvailable: boolean) {
    const session = localDb.getSession();
    if (session?.user?.id) {
      await cloudDb.setDoctorAvailability(session.user.id, isAvailable);
    }
    return { message: 'Availability updated' };
  },

  async setConsultFee(consultFee: number) {
    const rounded = Math.round(Number(consultFee));
    if (!Number.isFinite(rounded) || rounded < 0 || rounded > 50000) {
      throw new Error('Please enter a valid fee between ₹0 and ₹50,000.');
    }
    const session = localDb.getSession();
    if (session?.user?.id) {
      await cloudDb.setDoctorConsultFee(session.user.id, rounded);
      const localDocs = localDb.getDoctors();
      const idx = localDocs.findIndex(
        (d) => d.userId === session.user.id || (session.user.name && d.name === session.user.name)
      );
      if (idx >= 0) {
        localDocs[idx] = { ...localDocs[idx], consultFee: rounded };
        localDb.saveDoctors(localDocs);
      }
    }
    // Sync with Express backend when running locally
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocalHost) {
      try {
        await fetch('/api/doctors/me/fee', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ consultFee: rounded }),
        });
      } catch {
        // ignore if local Express server is not running
      }
    }
    return { consultFee: rounded, message: `Live consulting fee updated to ₹${rounded}.` };
  },

  async getQueue() {
    const session = localDb.getSession();
    if (!session || !session.user) return [];
    const [queue, patients, docs] = await Promise.all([
      cloudDb.getQueue(),
      cloudDb.getPatients(),
      cloudDb.getDoctors(),
    ]);
    const docMeta = docs.find(
      (d) =>
        d.userId === session.user.id ||
        (session.user.name && d.name === session.user.name)
    );
    const filtered = queue.filter((q) => {
      if (q.doctorId && q.doctorId === session.user.id) return true;
      if (docMeta) {
        if (q.doctorId && q.doctorId === docMeta.userId) return true;
        if (q.doctorName && q.doctorName === docMeta.name) return true;
      }
      return false;
    });
    return filtered.map((q) => normalizeQueueEntry(q, patients));
  },

  async getIncoming() {
    const session = localDb.getSession();
    if (!session?.user) return null;
    const all = await cloudDb.getConsultations();
    const normEmail = session.user.email?.trim().toLowerCase() || '';
    const match = all.find((c: any) => {
      if (c.status !== 'requested' && c.status !== 'in_queue') return false;
      const matchId =
        c.doctorId === session.user.id ||
        c.doctorUserId === session.user.id ||
        c.doctorMetaId === session.user.id;
      const matchEmail = Boolean(
        normEmail && c.doctorEmail?.trim().toLowerCase() === normEmail
      );
      return matchId || matchEmail;
    });
    return match || null;
  },
};

// -------------------------------------------------------------
// PATIENT API (Cloud Firestore)
// -------------------------------------------------------------
export const patientApi = {
  async getMe() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    let pat = await cloudDb.findPatientById(session.user.id);
    if (!pat && session.patient?.id) {
      pat = await cloudDb.findPatientById(session.patient.id);
    }
    if (!pat && session.user.phone) {
      pat = await cloudDb.findPatientByPhone(session.user.phone);
    }
    if (
      !pat &&
      session.patient &&
      (session.patient.id === session.user.id || session.patient.userId === session.user.id)
    ) {
      pat = session.patient;
    }
    return pat ? normalizePatient(pat) : null;
  },

  async search(queryText: string) {
    const raw = queryText.trim();
    const q = raw.toLowerCase();
    const qCompact = normalizeLookupInput(raw).toLowerCase();
    const qPhone10 = normalizePhone10(raw);
    const all = await cloudDb.getPatients();
    return all
      .filter((p) => {
        const uhid = (p.universalHealthId || (p as any).universal_health_id || '').toString();
        const opNum = (p.opNumber || (p as any).op_number || '').toString();
        const phoneStr = (p.phone || '').toString();
        const pPhone10 = normalizePhone10(phoneStr);
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (qPhone10.length === 10 && pPhone10 === qPhone10) ||
          (!isAbhaLike(raw) && phoneStr.includes(raw)) ||
          opNum.toLowerCase().includes(q) ||
          (qCompact.length > 0 && normalizeLookupInput(opNum).toLowerCase().includes(qCompact)) ||
          (qCompact.length > 0 && normalizeAbha(uhid) === qCompact) ||
          uhid.toLowerCase().includes(q)
        );
      })
      .map(normalizePatient);
  },

  async lookupForReception(rawInput: string) {
    const normalized = normalizeLookupInput(rawInput);
    if (!normalized) {
      return { patient: null, lastVisit: null, assignedDoctor: null, normalizedQuery: '' };
    }

    const [patients, queue, doctors] = await Promise.all([
      cloudDb.getPatientsStrict(),
      cloudDb.getQueue(),
      cloudDb.getDoctors(),
    ]);

    const normLower = normalized.toLowerCase();
    const phone10 = normalizePhone10(rawInput);

    // 1. Exact ABHA match (normalized, case-insensitive, ignores spaces & hyphens)
    let matched = patients.find((p) => {
      const uhid = p.universalHealthId || (p as any).universal_health_id || '';
      return Boolean(uhid) && normalizeAbha(uhid) === normLower;
    });

    // 2. Exact 10-digit mobile match (never matches ABHA strings stored in phone)
    if (!matched && phone10) {
      matched = patients.find((p) => normalizePhone10(p.phone) === phone10);
    }

    if (!matched) {
      return { patient: null, lastVisit: null, assignedDoctor: null, normalizedQuery: normalized };
    }

    const patientVisits = queue
      .filter((q) => q.patientId === matched!.id || q.patientId === matched!.userId)
      .sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
    const latestVisit = patientVisits[0] || null;
    const assignedDocMeta = latestVisit?.doctorId
      ? doctors.find((d) => d.userId === latestVisit.doctorId || d.id === latestVisit.doctorId)
      : undefined;

    return {
      patient: normalizePatient(matched),
      lastVisit: latestVisit?.registeredAt || null,
      assignedDoctor: assignedDocMeta?.name || latestVisit?.doctorName || null,
      normalizedQuery: normalized,
    };
  },

  async updatePhone(patientId: string, newPhone: string) {
    if (isAbhaLike(newPhone)) {
      throw { code: 'INVALID_PHONE', message: 'Please enter a valid 10-digit mobile number (not an ABHA ID).' };
    }
    const clean10 = normalizePhone10(newPhone);
    if (!clean10) {
      throw { code: 'INVALID_PHONE', message: 'Please enter a valid 10-digit mobile number.' };
    }
    const formatted = formatIndianPhone(clean10);
    const session = localDb.getSession();
    if (!session?.user) {
      throw { code: 'UNAUTHORIZED', message: 'You must be signed in.' };
    }
    const targetId = patientId || session.user.id;
    await cloudDb.assertUniquePatientPhone(formatted, targetId);

    const pat = await cloudDb.findPatientById(targetId);
    if (pat) {
      await cloudDb.addPatient({ ...pat, phone: formatted });
    }
    const updatedUser = { ...session.user, phone: formatted };
    await cloudDb.addUser(updatedUser);
    localDb.setSession(updatedUser, pat ? { ...pat, phone: formatted } : session.patient);
    return { message: 'Phone updated successfully', phone: formatted };
  },

  async getConsentedSummary(patientId: string) {
    const pat = await cloudDb.findPatientById(patientId);
    if (!pat) return null;
    const records = await cloudDb.getRecords(pat.id);
    const prescriptions = await cloudDb.getPrescriptions(pat.id);

    return {
      ...normalizePatient(pat),
      patient: normalizePatient(pat),
      allergies: pat.allergies,
      activeMedications: prescriptions.flatMap((p) => p.medications),
      records: enrichRecordsWithPrescriptions(records, prescriptions),
    };
  },
};

// -------------------------------------------------------------
// QUEUE API (OPD Visits - Cloud Firestore)
// -------------------------------------------------------------
export const queueApi = {
  async getHospitalQueue(hospitalId?: string) {
    const session = localDb.getSession();
    const effectiveHospitalId = hospitalId || session?.user?.hospitalId;
    const [queue, patients] = await Promise.all([cloudDb.getQueue(), cloudDb.getPatients()]);
    const filtered = effectiveHospitalId ? queue.filter((q) => q.hospitalId === effectiveHospitalId) : queue;
    return filtered.map((q) => normalizeQueueEntry(q, patients));
  },

  async getActiveSession() {
    const session = localDb.getSession();
    if (!session || !session.user) return null;
    const targetPatientId = session.patient?.id || session.user.id;
    const [queue, patients] = await Promise.all([cloudDb.getQueue(), cloudDb.getPatients()]);
    const myQueue = queue.find((q) => q.patientId === targetPatientId && q.status !== 'completed');
    return myQueue ? normalizeQueueEntry(myQueue, patients) : null;
  },

  async getByOpNumber(opNumber: string) {
    const [queue, patients] = await Promise.all([cloudDb.getQueue(), cloudDb.getPatients()]);
    const chosen = queue.find((q) => q.opNumber === opNumber);
    return chosen ? normalizeQueueEntry(chosen, patients) : null;
  },

  async checkIn(data: { patientId: string; hospitalId: string; doctorId?: string; vitals?: any }) {
    const [patient, doctors, hospitals, existingQueue, existingPatients] = await Promise.all([
      cloudDb.findPatientById(data.patientId),
      cloudDb.getDoctors().catch(() => []),
      cloudDb.getHospitals().catch(() => []),
      cloudDb.getQueue().catch(() => []),
      cloudDb.getPatients().catch(() => []),
    ]);
    const assignedDoc = data.doctorId
      ? doctors.find((d) => d.userId === data.doctorId || d.id === data.doctorId)
      : undefined;
    const hospital = hospitals.find((h) => h.id === data.hospitalId);
    const usedOpNumbers = [
      ...existingQueue.map((q) => q.opNumber),
      ...existingPatients.map((p) => p.opNumber),
    ];
    const newEntry: LocalQueueEntry = {
      id: `queue-${Date.now()}`,
      opNumber: generateUniqueOpNumber(usedOpNumbers),
      patientId: data.patientId,
      patientName: patient?.name || 'Walk-in Patient',
      doctorId: assignedDoc?.userId || data.doctorId || '',
      doctorName: assignedDoc?.name || 'Attending Physician',
      hospitalId: data.hospitalId,
      hospitalName: hospital?.name || 'Apollo Health City',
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
function enrichRecordsWithPrescriptions(records: any[], prescriptions: any[]) {
  if (!prescriptions || prescriptions.length === 0) {
    return records;
  }

  const rxByNumber = new Map<string, any>();
  for (const rx of prescriptions) {
    if (rx?.rxNumber) {
      rxByNumber.set(rx.rxNumber, rx);
    }
  }

  return records.map((rec: any) => {
    const v = rec?.vitals || {};
    const titleMatch = typeof rec?.title === 'string' ? rec.title.match(/\b(RX-\d{4}-\d+)\b/i) : null;
    const rxNum = v.rxNumber || (titleMatch ? titleMatch[1] : undefined);
    const matchedRx = rxNum ? rxByNumber.get(rxNum) : undefined;
    if (!matchedRx) return rec;

    const mergedVitals: Record<string, any> = {
      ...v,
      rxNumber: v.rxNumber || matchedRx.rxNumber,
      diagnosis: v.diagnosis || matchedRx.diagnosis,
      medications: Array.isArray(v.medications) && v.medications.length > 0 ? v.medications : matchedRx.medications,
      medicationsCount:
        v.medicationsCount || (Array.isArray(matchedRx.medications) ? matchedRx.medications.length : undefined),
      medicationsSummary:
        v.medicationsSummary ||
        (Array.isArray(matchedRx.medications)
          ? matchedRx.medications
              .map((m: any) => [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
              .join(', ')
          : undefined),
      ...(v.advice || matchedRx.advice ? { advice: v.advice || matchedRx.advice } : {}),
      ...(v.followUpDate || matchedRx.followUpDate ? { followUpDate: v.followUpDate || matchedRx.followUpDate } : {}),
    };

    return { ...rec, vitals: mergedVitals };
  });
}

export const recordsApi = {
  async getPatientRecords(patientId: string) {
    const [records, prescriptions] = await Promise.all([
      cloudDb.getRecords(patientId),
      cloudDb.getPrescriptions(patientId).catch(() => []),
    ]);

    return enrichRecordsWithPrescriptions(records, prescriptions);
  },

  async uploadRecord(formData: FormData) {
    const id = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const file = formData.get('file') as File | null;
    const patientId = (formData.get('patientId') as string) || 'pat-rahul';
    const docType = (formData.get('documentType') as string) || 'Clinical Document';
    const rawTitle = (formData.get('title') as string) || (file ? file.name.replace(/\.[^/.]+$/, '') : 'Clinical Diagnostic Report');
    const title = (rawTitle.trim() || 'Clinical Diagnostic Report').slice(0, 480);
    const vitalsRaw = formData.get('vitals') as string | null;
    const hospitalId = (formData.get('hospitalId') as string) || '';

    let vitals: Record<string, any> | undefined;
    if (vitalsRaw) {
      try {
        vitals = JSON.parse(vitalsRaw);
      } catch {
        vitals = undefined;
      }
    }

    const session = localDb.getSession();
    let hospitalName = (formData.get('hospitalName') as string) || '';
    if (!hospitalName) {
      const targetHospId = hospitalId || session?.user?.hospitalId;
      if (targetHospId) {
        const hospitals = await cloudDb.getHospitals().catch(() => []);
        const matchedHosp = hospitals.find((h) => h.id === targetHospId);
        if (matchedHosp?.name) hospitalName = matchedHosp.name;
      }
    }
    if (!hospitalName) {
      hospitalName = session?.user?.role === 'patient' ? 'Patient Self-Upload' : 'Apollo Health City';
    }

    const doctorName =
      (formData.get('doctorName') as string) ||
      (session?.user?.role === 'doctor' ? session.user.name : 'Attending Physician');

    let fileUrl: string | null = null;
    if (file && file instanceof File) {
      if (!isAllowedMedicalFile(file)) {
        throw new Error(`Unsupported format for "${file.name}". Only JPEG/JPG and PDF files are allowed.`);
      }
      fileUrl = await uploadFileToCloudinary(file, `sushriq_records/${patientId}`);
    }

    const rec = {
      id,
      patientId,
      type: docType,
      title,
      hospitalName,
      doctorName,
      ...(vitals ? { vitals } : {}),
      fileUrl,
      filePath: fileUrl,
      fileName: file?.name || null,
      mimeType: file?.type || (file?.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
      createdAt: new Date().toISOString(),
    };
    await cloudDb.addRecord(rec);
    return {
      message: fileUrl ? 'Record uploaded and saved.' : 'Record saved.',
      recordId: id,
      fileUrl,
    };
  },
};

// -------------------------------------------------------------
// CONSULTATION API (Tele-Clinic - Cloud Firestore)
// -------------------------------------------------------------
export const consultationApi = {
  async request(
    doctorId: string,
    consentScope = 'summary_and_prescriptions',
    selectedDoctorInfo?: {
      id?: string;
      userId?: string;
      name?: string;
      specialty?: string;
      email?: string;
    }
  ) {
    if (!firebaseAuth.currentUser) {
      await signInWithEmailAndPassword(firebaseAuth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!').catch(() => {});
    }

    const id = `tele-${Date.now()}`;
    const session = localDb.getSession();
    const [docs, patients, existingConsults] = await Promise.all([
      cloudDb.getDoctors().catch(() => []),
      cloudDb.getPatients().catch(() => []),
      cloudDb.getConsultations().catch(() => []),
    ]);

    const fallbackEmail = (selectedDoctorInfo?.email || '').trim().toLowerCase();
    const docMeta = docs.find(
      (d) =>
        d.id === doctorId ||
        d.userId === doctorId ||
        (selectedDoctorInfo?.userId && d.userId === selectedDoctorInfo.userId) ||
        (selectedDoctorInfo?.id && d.id === selectedDoctorInfo.id) ||
        (fallbackEmail && d.email?.trim().toLowerCase() === fallbackEmail)
    );
    const pat =
      (session?.patient && patients.find((p) => p.id === session.patient.id)) ||
      session?.patient ||
      patients[0];

    const targetDocUserId = docMeta?.userId || selectedDoctorInfo?.userId || doctorId;
    const targetDocMetaId = docMeta?.id || selectedDoctorInfo?.id || doctorId;
    const targetDocEmail = (docMeta?.email || selectedDoctorInfo?.email || '').trim().toLowerCase();
    const targetDocName = docMeta?.name || selectedDoctorInfo?.name || 'Selected Specialist';
    const targetDocSpecialty = docMeta?.specialty || selectedDoctorInfo?.specialty || 'Specialist';

    const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
    const doctorIsBusy = existingConsults.some((item: any) => {
      const sameDoctor =
        (targetDocUserId && (item.doctorId === targetDocUserId || item.doctorUserId === targetDocUserId)) ||
        (targetDocMetaId && (item.doctorMetaId === targetDocMetaId || item.doctorId === targetDocMetaId)) ||
        (targetDocEmail && item.doctorEmail?.trim().toLowerCase() === targetDocEmail);
      const createdMs = Date.parse(item.createdAt || '');
      const isRecent = Number.isFinite(createdMs) ? createdMs >= tenMinutesAgo : true;
      return sameDoctor && isRecent && (item.status === 'in_progress' || item.status === 'accepted');
    });

    const now = new Date().toISOString();
    const c = {
      id,
      doctorId: targetDocUserId,
      doctorMetaId: targetDocMetaId,
      doctorUserId: targetDocUserId,
      doctorEmail: docMeta?.email || selectedDoctorInfo?.email || '',
      doctorName: targetDocName,
      doctor_name: targetDocName,
      doctorSpecialty: targetDocSpecialty,
      doctor_specialty: targetDocSpecialty,
      patientId: pat?.id || session?.user?.id || 'pat-rahul',
      patientName: pat?.name || session?.user?.name || 'Patient',
      patient_name: pat?.name || session?.user?.name || 'Patient',
      patient_age: pat?.age ?? 34,
      patient_gender: pat?.gender || 'Male',
      patient_blood_group: pat?.bloodGroup || 'O+',
      universal_health_id: pat?.universalHealthId || 'ABHA-2026-9021-4412',
      status: doctorIsBusy ? 'in_queue' : 'requested',
      doctorBusy: doctorIsBusy,
      ...(doctorIsBusy ? { queuedAt: now } : {}),
      consentScope,
      createdAt: now,
    };
    await cloudDb.addConsultation(c);
    await cloudDb.upsertCallHistory({
      id: `call-${id}`,
      consultationId: id,
      patientId: c.patientId,
      patientName: c.patientName,
      doctorId: c.doctorId,
      doctorName: c.doctorName,
      startedAt: c.createdAt,
      acceptedAt: null,
      endedAt: null,
      durationSeconds: 0,
      status: 'missed',
      prescription: null,
    });
    return c;
  },

  async get(id: string) {
    const c = await cloudDb.getConsultationById(id);
    if (c) {
      return {
        ...c,
        doctorName: c.doctorName || c.doctor_name || '',
        doctor_name: c.doctor_name || c.doctorName || '',
        doctorSpecialty: c.doctorSpecialty || c.doctor_specialty || 'Specialist',
        doctor_specialty: c.doctor_specialty || c.doctorSpecialty || 'Specialist',
        patientName: c.patientName || c.patient_name || 'Patient',
        patient_name: c.patient_name || c.patientName || 'Patient',
      };
    }
    return null;
  },

  async moveToQueue(id: string) {
    const queuedAt = new Date().toISOString();
    await cloudDb.updateConsultationStatus(id, 'in_queue', { queuedAt, doctorBusy: true }).catch(() => {});
    return { message: 'Moved to queue', queuedAt };
  },

  async accept(id: string) {
    const acceptedAt = new Date().toISOString();
    await cloudDb.updateConsultationStatus(id, 'in_progress', { acceptedAt }).catch(() => {});
    const all = await cloudDb.getConsultations().catch(() => []);
    const c = all.find((item: any) => item.id === id);
    if (c) {
      await cloudDb.upsertCallHistory({
        id: `call-${id}`,
        consultationId: id,
        patientId: c.patientId,
        patientName: c.patientName || c.patient_name || 'Patient',
        doctorId: c.doctorId,
        doctorName: c.doctorName || 'Doctor',
        startedAt: c.createdAt || acceptedAt,
        acceptedAt,
        endedAt: null,
        durationSeconds: 0,
        status: 'accepted',
      });
    }
    return { message: 'Accepted' };
  },

  async decline(id: string) {
    const endedAt = new Date().toISOString();
    await cloudDb.updateConsultationStatus(id, 'declined', { endedAt }).catch(() => {});
    const all = await cloudDb.getConsultations().catch(() => []);
    const c = all.find((item: any) => item.id === id);
    if (c) {
      await cloudDb.upsertCallHistory({
        id: `call-${id}`,
        consultationId: id,
        patientId: c.patientId,
        patientName: c.patientName || c.patient_name || 'Patient',
        doctorId: c.doctorId,
        doctorName: c.doctorName || 'Doctor',
        startedAt: c.createdAt || endedAt,
        acceptedAt: null,
        endedAt,
        durationSeconds: 0,
        status: 'declined',
      });
    }
    return { message: 'Declined' };
  },

  async end(id: string, reason?: 'completed' | 'ended_early' | 'missed') {
    const endedAt = new Date().toISOString();

    const [allConsults, existingCalls] = await Promise.all([
      cloudDb.getConsultations().catch(() => []),
      cloudDb.getCallHistory().catch(() => []),
    ]);
    const c = allConsults.find((item: any) => item.id === id);
    const prevCall = existingCalls.find((h: any) => h.consultationId === id || h.id === `call-${id}`);

    const acceptedMs = Date.parse(c?.acceptedAt || prevCall?.acceptedAt || '');
    const startMs = Date.parse(c?.createdAt || prevCall?.startedAt || '');
    const endMs = Date.parse(endedAt);
    const wasAccepted =
      (Number.isFinite(acceptedMs) && acceptedMs > 0) ||
      c?.status === 'in_progress' ||
      c?.status === 'accepted' ||
      prevCall?.status === 'accepted';
    const durationSeconds = wasAccepted
      ? Math.max(1, Math.round((endMs - (Number.isFinite(acceptedMs) && acceptedMs > 0 ? acceptedMs : endMs)) / 1000))
      : 0;

    let finalStatus: 'accepted' | 'declined' | 'missed' = 'missed';
    if (wasAccepted) {
      finalStatus = 'accepted';
    } else if (c?.status === 'declined' || prevCall?.status === 'declined') {
      finalStatus = 'declined';
    } else if (reason === 'missed') {
      finalStatus = 'missed';
    } else {
      finalStatus = 'missed';
    }

    await cloudDb.updateConsultationStatus(id, finalStatus === 'declined' ? 'declined' : 'ended', { endedAt }).catch(() => {});

    await cloudDb.upsertCallHistory({
      id: `call-${id}`,
      consultationId: id,
      patientId: c?.patientId || prevCall?.patientId || 'pat-rahul',
      patientName: c?.patientName || c?.patient_name || prevCall?.patientName || 'Patient',
      doctorId: c?.doctorId || prevCall?.doctorId || '',
      doctorName: c?.doctorName || prevCall?.doctorName || 'Doctor',
      startedAt: c?.createdAt || prevCall?.startedAt || (Number.isFinite(startMs) ? new Date(startMs).toISOString() : endedAt),
      acceptedAt: c?.acceptedAt || prevCall?.acceptedAt || null,
      endedAt,
      durationSeconds,
      status: finalStatus,
    });

    return { message: 'Call completed', durationSeconds, status: finalStatus };
  },

  async getMessages(id: string) {
    return cloudDb.getMessages(id);
  },

  async sendMessage(id: string, content: string) {
    const session = localDb.getSession();
    const now = new Date().toISOString();
    const msg = {
      id: `msg-${Date.now()}`,
      consultationId: id,
      content,
      senderId: session?.user?.id || 'user',
      sender_id: session?.user?.id || 'user',
      senderName: session?.user?.name || 'Participant',
      sender_name: session?.user?.name || 'Participant',
      senderRole: session?.user?.role || 'patient',
      sender_role: session?.user?.role || 'patient',
      createdAt: now,
      created_at: now,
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
    const all = await cloudDb.getConsultations().catch(() => []);
    const consult = all.find((c: any) => c.id === id);
    const session = localDb.getSession();

    const patientId = consult?.patientId || 'pat-rahul';
    const doctorId = consult?.doctorId || session?.user?.id || '';
    const doctorName = consult?.doctorName || session?.user?.name || 'Attending Physician';
    const now = new Date().toISOString();
    const rxNumber = `RX-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const rx = {
      id: `rx-${Date.now()}`,
      consultationId: id,
      patientId,
      doctorId,
      rxNumber,
      diagnosis: data.diagnosis,
      medications: data.medications,
      ...(data.advice ? { advice: data.advice } : {}),
      ...(data.followUpDate ? { followUpDate: data.followUpDate } : {}),
      createdAt: now,
    };
    await cloudDb.addPrescription(rx);

    // Also save directly into the patient's medical history (records collection)
    const rxVitals: Record<string, any> = {
      rxNumber,
      diagnosis: data.diagnosis,
      medications: data.medications,
      medicationsCount: data.medications.length,
      medicationsSummary: data.medications
        .map((m) => [m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' '))
        .join(', '),
      ...(data.advice ? { advice: data.advice } : {}),
      ...(data.followUpDate ? { followUpDate: data.followUpDate } : {}),
    };

    await cloudDb.addRecord({
      id: `rec-rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      patientId,
      type: 'e-prescription',
      title: `e-Prescription (${rxNumber}): ${data.diagnosis}`,
      hospitalName: 'Sushriq Virtual Tele-Clinic',
      doctorName,
      vitals: rxVitals,
      createdAt: now,
    });

    // Attach issued prescription to call history record
    const existingCalls = await cloudDb.getCallHistory().catch(() => []);
    const prevCall = existingCalls.find((h: any) => h.consultationId === id || h.id === `call-${id}`);
    await cloudDb.upsertCallHistory({
      id: `call-${id}`,
      consultationId: id,
      patientId,
      patientName: consult?.patientName || consult?.patient_name || prevCall?.patientName || 'Patient',
      doctorId,
      doctorName,
      startedAt: consult?.createdAt || prevCall?.startedAt || now,
      acceptedAt: consult?.acceptedAt || prevCall?.acceptedAt || now,
      endedAt: prevCall?.endedAt || null,
      durationSeconds: prevCall?.durationSeconds || 0,
      status: prevCall?.status === 'declined' ? 'declined' : prevCall?.status === 'missed' ? 'missed' : 'accepted',
      prescription: {
        rxNumber,
        diagnosis: data.diagnosis,
        medications: data.medications,
        ...(data.advice ? { advice: data.advice } : {}),
        ...(data.followUpDate ? { followUpDate: data.followUpDate } : {}),
      },
    });

    return { message: 'Prescription issued and saved to patient history', rxNumber, prescriptionId: rx.id };
  },

  async getMyCallHistory() {
    const session = localDb.getSession();
    if (!session?.user) return [];
    const all = await cloudDb.getCallHistory();
    if (session.user.role === 'doctor') {
      return all.filter(
        (c) =>
          c.doctorId === session.user.id ||
          (session.user.name && c.doctorName === session.user.name)
      );
    }
    if (session.user.role === 'patient') {
      const targetPatId = session.patient?.id || session.user.id;
      return all.filter(
        (c) =>
          c.patientId === targetPatId ||
          c.patientId === session.user.id ||
          (session.user.name && c.patientName === session.user.name)
      );
    }
    return [];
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
      meds = meds.filter((m) => m.brandName.toLowerCase().includes(q) || m.genericMolecule.toLowerCase().includes(q));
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
      procs = procs.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    if (category && category !== 'All') {
      procs = procs.filter((p) => p.category === category);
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
