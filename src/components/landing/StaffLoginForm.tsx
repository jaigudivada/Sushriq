import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

interface StaffLoginFormProps {
  role: 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'admin';
  presetEmail?: string;
  presetPassword?: string;
}

export const StaffLoginForm: React.FC<StaffLoginFormProps> = ({
  role,
  presetEmail = '',
  presetPassword = '',
}) => {
  const [email, setEmail] = useState(presetEmail);
  const [password, setPassword] = useState(presetPassword);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { loginStaff } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (presetEmail) setEmail(presetEmail);
    if (presetPassword) setPassword(presetPassword);
  }, [presetEmail, presetPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setLoading(true);
    setError(null);

    try {
      const user = await loginStaff(email.trim(), password);
      const routeMap: Record<string, string> = {
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        admin: '/admin/main',
      };
      const dest = user.mustChangePassword ? '/profile' : routeMap[user.role] || '/';
      navigate(dest, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const roleTitles: Record<typeof role, string> = {
    doctor: 'Doctor portal',
    receptionist: 'Desk reception portal',
    main_admin: 'Main admin portal',
    hospital_admin: 'Hospital admin portal',
    admin: 'Admin portal',
  };

  return (
    <div className="space-y-4 font-sans">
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
          <div className="p-3 rounded-lg text-12 font-medium bg-red-50 text-red-800 border border-red-200">
            {error}
          </div>
        )}

        <div className="pt-1">
          <Button
            type="submit"
            className="w-full text-14"
            disabled={loading}
          >
            {loading ? 'Signing in...' : `Sign in as ${role.replace('_', ' ')}`}
          </Button>
        </div>
      </form>
    </div>
  );
};
