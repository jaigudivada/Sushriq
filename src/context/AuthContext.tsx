import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../lib/api';

export type UserRole = 'patient' | 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'admin';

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
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [patient, setPatient] = useState<any | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [isHospitalInactive] = useState<boolean>(false);

  const fetchSession = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      if (res.status === 'authenticated' && res.user) {
        setUser(res.user);
        setPatient(res.patient || null);
        setStatus('authenticated');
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
      setPatient(res.patient || null);
      setStatus('authenticated');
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

  const role = user?.role || null;
  const hospitalId = user?.hospitalId || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        patient,
        status,
        role,
        hospitalId,
        isHospitalInactive,
        isLoading: status === 'loading',
        isAuthenticated: status === 'authenticated',
        loginStaff,
        requestOtp,
        verifyOtp,
        registerPatient,
        logout,
        refreshAuth: fetchSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
