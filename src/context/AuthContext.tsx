import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../lib/api';
import { localDb } from '../lib/localStorageDb';
import { firebaseAuth } from '../lib/firebaseAuth';
import { syncEmergencyCard } from '../lib/emergencyCard';
import { signInWithEmailAndPassword } from 'firebase/auth';

export type UserRole = 'patient' | 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'ambulance_provider' | 'admin';

export interface UserSession {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  role: UserRole;
  hospitalId?: string | null;
  mustChangePassword?: boolean;
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextType {
  user: UserSession | null;
  patient: any | null;
  status: AuthStatus;
  role: UserRole | null;
  hospitalId: string | null;
  isHospitalInactive: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginStaff: (email: string, pass: string) => Promise<UserSession>;
  requestOtp: (phone: string) => Promise<{ message: string; devOtp?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ requiresRegistration?: boolean; phone?: string; user?: UserSession }>;
  registerPatient: (data: any) => Promise<UserSession>;
  loginAsDemo: (role: UserRole) => UserSession;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Synchronously initialize from local storage session so there is zero flash/delay
  const initialSession = localDb.getSession();
  const [user, setUser] = useState<UserSession | null>(initialSession?.user || null);
  const [patient, setPatient] = useState<any | null>(initialSession?.patient || null);
  const [status, setStatus] = useState<AuthStatus>(initialSession?.user ? 'authenticated' : 'anonymous');
  const [isHospitalInactive] = useState<boolean>(false);

  const fetchSession = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      if (res.status === 'authenticated' && res.user) {
        setUser(res.user);
        setPatient(res.patient || null);
        setStatus('authenticated');
        if (res.user.role === 'patient' && res.patient) {
          syncEmergencyCard(res.patient, res.user).catch(() => {});
        }
      } else {
        setUser(null);
        setPatient(null);
        setStatus('anonymous');
      }
    } catch {
      setUser(null);
      setPatient(null);
      setStatus('anonymous');
    }
  }, []);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const loginStaff = async (email: string, pass: string): Promise<UserSession> => {
    setStatus('loading');
    try {
      const res = await authApi.loginStaff(email, pass);
      setUser(res.user);
      setPatient(null);
      setStatus('authenticated');
      return res.user;
    } catch (err) {
      setUser(null);
      setStatus('anonymous');
      throw err;
    }
  };

  const loginAsDemo = (targetRole: UserRole): UserSession => {
    let targetUser: any = null;
    let targetPatient: any = null;

    if (targetRole === 'patient') {
      targetUser = {
        id: 'pat-rahul',
        role: 'patient',
        name: 'Rahul Mehra',
        email: 'rahul.mehra@demo.in',
        phone: '+91 98765 43210',
        status: 'active',
      };
      targetPatient = localDb.findPatientById('pat-rahul') || localDb.getPatients()[0];
    } else if (targetRole === 'doctor') {
      targetUser = localDb.findUserByEmail('dr.vikram@apollo.demo') || {
        id: 'doc-vikram',
        role: 'doctor',
        name: 'Dr. Vikramaditya Reddy',
        email: 'dr.vikram@apollo.demo',
        hospitalId: 'hosp-apollo',
        status: 'active',
      };
    } else if (targetRole === 'receptionist') {
      targetUser = localDb.findUserByEmail('reception@apollo.demo') || {
        id: 'rec-priya',
        role: 'receptionist',
        name: 'Priya Verma',
        email: 'reception@apollo.demo',
        hospitalId: 'hosp-apollo',
        status: 'active',
      };
    } else if (targetRole === 'hospital_admin') {
      targetUser = localDb.findUserByEmail('admin@apollo.demo') || {
        id: 'admin-apollo',
        role: 'hospital_admin',
        name: 'Apollo Hospital Admin',
        email: 'admin@apollo.demo',
        hospitalId: 'hosp-apollo',
        status: 'active',
      };
    } else if (targetRole === 'ambulance_provider') {
      targetUser = localDb.findUserByEmail('godavari.ems@sushriq.demo') || {
        id: 'amb-godavari',
        role: 'ambulance_provider',
        name: 'Godavari Private EMS Network',
        email: 'godavari.ems@sushriq.demo',
        phone: '+91 98481 90108',
        city: 'Rajahmundry (RJY)',
        status: 'active',
      };
    } else {
      // main_admin
      targetUser = localDb.findUserByEmail('admin@sushriq.demo') || {
        id: 'admin-main',
        role: 'main_admin',
        name: 'Super Main Admin',
        email: 'admin@sushriq.demo',
        status: 'active',
      };
    }

    if (targetRole === 'patient') {
      signInWithEmailAndPassword(firebaseAuth, 'rahul.mehra@demo.in', 'Patient#Rahul2026!').catch(() => {});
    } else if (targetUser?.email && targetUser?.password) {
      signInWithEmailAndPassword(firebaseAuth, targetUser.email, targetUser.password).catch(() => {});
    }

    const { password: _omit, ...safeUser } = targetUser;
    localDb.setSession(safeUser, targetPatient);
    setUser(safeUser);
    setPatient(targetPatient);
    setStatus('authenticated');
    if (safeUser.role === 'patient' && targetPatient) {
      syncEmergencyCard(targetPatient, safeUser).catch(() => {});
    }
    return safeUser;
  };

  const requestOtp = async (phone: string) => {
    return authApi.requestOtp(phone);
  };

  const verifyOtp = async (phone: string, code: string) => {
    setStatus('loading');
    try {
      const res = await authApi.verifyOtp(phone, code);
      if (res.requiresRegistration) {
        setStatus('anonymous');
        return { requiresRegistration: true, phone: res.phone };
      }
      if (res.user) {
        setUser(res.user);
        setPatient(res.patient || null);
        setStatus('authenticated');
        if (res.user.role === 'patient' && res.patient) {
          syncEmergencyCard(res.patient, res.user).catch(() => {});
        }
      }
      return res;
    } catch (err) {
      setUser(null);
      setStatus('anonymous');
      throw err;
    }
  };

  const registerPatient = async (data: any): Promise<UserSession> => {
    setStatus('loading');
    try {
      const res = await authApi.registerPatient(data);
      setUser(res.user);
      setPatient(res.patient);
      setStatus('authenticated');
      if (res.patient) {
        syncEmergencyCard(res.patient, res.user).catch(() => {});
      }
      return res.user;
    } catch (err) {
      setUser(null);
      setStatus('anonymous');
      throw err;
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setPatient(null);
      setStatus('anonymous');
    }
  };

  const refreshAuth = async () => {
    await fetchSession();
  };

  const value: AuthContextType = {
    user,
    patient,
    status,
    role: user?.role || null,
    hospitalId: user?.hospitalId || null,
    isHospitalInactive,
    isLoading: status === 'loading',
    isAuthenticated: status === 'authenticated' && !!user,
    loginStaff,
    requestOtp,
    verifyOtp,
    registerPatient,
    loginAsDemo,
    logout,
    refreshAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
