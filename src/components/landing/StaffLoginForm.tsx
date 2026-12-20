import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../lib/api';
import { isValidEmail, isValidMobile10, sanitizeMobile10 } from '../../lib/patientIdentity';
import { AMBULANCE_CITIES } from '../../lib/ambulanceData';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import GlideSelect from '../ui/GlideSelect';

interface StaffLoginFormProps {
  role: 'doctor' | 'receptionist' | 'main_admin' | 'hospital_admin' | 'ambulance_provider' | 'admin';
  presetEmail?: string;
  presetPassword?: string;
}

const DEFAULT_CREDENTIALS: Record<string, { email: string; pass: string }> = {
  doctor: { email: 'dr.vikram@apollo.demo', pass: 'Doctor#Vikram2026!' },
  receptionist: { email: 'reception@apollo.demo', pass: 'Reception#Priya2026!' },
  hospital_admin: { email: 'admin@apollo.demo', pass: 'Sushriq#Apollo2026!' },
  ambulance_provider: { email: 'godavari.ems@sushriq.demo', pass: 'Ambulance#Godavari2026!' },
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
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password & Ambulance Provider Registration state
  const [mode, setMode] = useState<'login' | 'forgot_email' | 'register_ambulance'>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState(AMBULANCE_CITIES[0].name);
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const { loginStaff, refreshAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const creds = DEFAULT_CREDENTIALS[role];
    if (creds) {
      setEmail(presetEmail || creds.email);
      setPassword(presetPassword || creds.pass);
    }
    setMode('login');
    setError(null);
    setSuccessMsg(null);
  }, [role, presetEmail, presetPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const user = await loginStaff(email.trim(), password);
      const routeMap: Record<string, string> = {
        doctor: '/doctor',
        receptionist: '/reception',
        main_admin: '/admin/main',
        hospital_admin: '/admin/hospital',
        ambulance_provider: '/ambulance-provider',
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

  const handleRegisterAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || regPassword.length < 6 || !regPhone.trim()) {
      setError('Please fill in operator name, email, phone, and a password (min 6 chars).');
      return;
    }
    if (!isValidMobile10(regPhone)) {
      setError('Please enter a valid 10-digit mobile number (digits only).');
      return;
    }
    if (!isValidEmail(regEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authApi.registerAmbulanceProvider({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        city: regCity,
        password: regPassword,
      });
      await refreshAuth();
      navigate('/ambulance-provider', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Failed to register ambulance provider.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgot = () => {
    setMode('forgot_email');
    setResetEmail(email.trim());
    setError(null);
    setSuccessMsg(null);
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(resetEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await authApi.requestPasswordReset(resetEmail);
      setEmail(resetEmail.trim());
      setPassword('');
      setMode('login');
      setSuccessMsg(res.message);
    } catch (err: any) {
      setError(err.message || 'Could not send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const roleTitles: Record<typeof role, string> = {
    doctor: 'Doctor',
    receptionist: 'Desk Receptionist',
    main_admin: 'Main Admin',
    hospital_admin: 'Hospital Admin',
    ambulance_provider: 'Ambulance Provider',
    admin: 'Admin',
  };

  if (mode === 'register_ambulance') {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-[15px] font-semibold text-[#0A0A0C]">Register ambulance fleet account</h3>
          <p className="text-[13px] text-[#1E293B]">
            Create an ambulance provider account to list vehicles and accept local or inter-city dispatch requests.
          </p>
        </div>

        <form onSubmit={handleRegisterAmbulance} className="space-y-3">
          <Input
            label="Operator / Fleet Name"
            type="text"
            placeholder="e.g. Godavari Critical EMS"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Input
              label="Contact Phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="\d{10}"
              placeholder="10-digit mobile"
              value={regPhone}
              onChange={(e) => {
                setRegPhone(sanitizeMobile10(e.target.value));
                setError(null);
              }}
              required
            />
            <div>
              <label className="block text-[13px] font-medium text-[#0A0A0C] mb-1">Base City</label>
              <GlideSelect
                value={regCity}
                onChange={(val) => setRegCity(val)}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Base City"
                size="lg"
                menuWidth={180}
              />
            </div>
          </div>
          <Input
            label="Provider Email"
            type="email"
            placeholder="dispatch@ems.com"
            value={regEmail}
            onChange={(e) => setRegEmail(e.target.value)}
            required
          />
          <Input
            label="Password (min 6 chars)"
            type="password"
            placeholder="Create password"
            value={regPassword}
            onChange={(e) => setRegPassword(e.target.value)}
            required
            minLength={6}
          />
          {error && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="h-10 px-3 text-[13px]"
            >
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1 text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Register & Sign In'}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  if (mode === 'forgot_email') {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-[15px] font-semibold text-[#0A0A0C]">Reset staff password</h3>
          <p className="text-[13px] text-[#1E293B]">
            Enter your registered email ID. Firebase will send a password-reset link directly to your inbox.
          </p>
        </div>

        <form onSubmit={handleSendResetEmail} className="space-y-3">
          <Input
            label="Registered email ID"
            type="email"
            placeholder="name@hospital.com"
            value={resetEmail}
            onChange={(e) => {
              setResetEmail(e.target.value);
              setError(null);
            }}
            required
            autoFocus
          />

          {error && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="h-10 px-3 text-[13px]"
            >
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1 text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
              disabled={loading}
            >
              {loading ? 'Sending email...' : 'Send reset email'}
            </Button>
          </div>
        </form>
      </div>
    );
  }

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

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="block text-[13px] font-medium text-[#0A0A0C]">Password</label>
            <button
              type="button"
              onClick={handleOpenForgot}
              className="text-[12px] font-semibold text-[#FF5C00] hover:text-[#E04F00] cursor-pointer bg-transparent border-0 p-0"
            >
              Forgot password?
            </button>
          </div>
          <Input
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            required
          />
        </div>

        {successMsg && (
          <div className="p-2.5 rounded-lg text-[13px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
            {successMsg}
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
            {error}
          </div>
        )}

        <div className="pt-1 space-y-2.5">
          <Button
            type="submit"
            className="w-full text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
            disabled={loading}
          >
            {loading ? 'Authenticating...' : `Sign in as ${roleTitles[role]}`}
          </Button>
          {role === 'ambulance_provider' && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setMode('register_ambulance');
                }}
                className="text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] bg-transparent border-0 cursor-pointer"
              >
                New ambulance operator? Register fleet account
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
