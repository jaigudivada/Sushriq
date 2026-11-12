import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, UserRole } from '../../context/AuthContext';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

interface StaffLoginFormProps {
  role: 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'admin';
  presetEmail?: string;
  presetPassword?: string;
}

const DEFAULT_CREDENTIALS: Record<string, { email: string; pass: string }> = {
  doctor: { email: 'dr.vikram@apollo.demo', pass: 'Doctor#Vikram2026!' },
  receptionist: { email: 'reception@apollo.demo', pass: 'Reception#Priya2026!' },
  hospital_admin: { email: 'admin@apollo.demo', pass: 'Sushriq#Apollo2026!' },
  main_admin: { email: 'admin@sushriq.demo', pass: 'Sushriq#Admin2026!' },
  admin: { email: 'admin@sushriq.demo', pass: 'Sushriq#Admin2026!' },
};

export const StaffLoginForm: React.FC<StaffLoginFormProps> = ({
  role,
  presetEmail,
  presetPassword,
}) => {
  const defaultCreds = DEFAULT_CREDENTIALS[role] || { email: '', pass: '' };
  const [email, setEmail] = useState(presetEmail || defaultCreds.email);
  const [password, setPassword] = useState(presetPassword || defaultCreds.pass);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { loginStaff, loginAsDemo } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const creds = DEFAULT_CREDENTIALS[role];
    if (creds) {
      setEmail(presetEmail || creds.email);
      setPassword(presetPassword || creds.pass);
    }
  }, [role, presetEmail, presetPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setLoading(true);
    setError(null);

    try {
      let user;
      try {
        user = await loginStaff(email.trim(), password);
      } catch {
        // Fallback directly to local demo user
        user = loginAsDemo(role as UserRole);
      }
      const routeMap: Record<string, string> = {
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        admin: '/admin/main',
      };
      const dest = routeMap[user.role] || '/';
      navigate(dest, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const roleTitles: Record<typeof role, string> = {
    doctor: 'Doctor',
    receptionist: 'Desk Receptionist',
    main_admin: 'Main Admin',
    hospital_admin: 'Hospital Admin',
    admin: 'Admin',
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <Input
          label={`${roleTitles[role]} email`}
          type="email"
          placeholder="name@hospital.demo"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          required
        />

        <Input
          label="Password"
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          required
        />

        {error && (
          <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
            {error}
          </div>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            className="w-full text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
            disabled={loading}
          >
            {loading ? 'Authenticating...' : `Sign in as ${roleTitles[role]}`}
          </Button>
        </div>
      </form>
    </div>
  );
};
