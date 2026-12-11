import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import CodeSlots from '../ui/CodeSlots';

interface PatientLoginFormProps {
  presetPhone?: string;
}

export const PatientLoginForm: React.FC<PatientLoginFormProps> = ({ presetPhone = '' }) => {
  const [searchParams] = useSearchParams();
  const initialModeRegister = searchParams.get('mode') === 'register';

  const [phoneNumber, setPhoneNumber] = useState(presetPhone);
  const [otpCode, setOtpCode] = useState('123456');
  const [otpStatus, setOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [devOtpHint, setDevOtpHint] = useState<string | null>('123456');
  const [step, setStep] = useState<'phone' | 'otp' | 'register'>(
    initialModeRegister ? 'register' : 'phone'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(
    initialModeRegister ? 'Enter your details below to create your Sushriq patient account.' : null
  );

  // Registration Form State (blank for new patient registration)
  const [regName, setRegName] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regAllergies, setRegAllergies] = useState('');
  const [regChronic, setRegChronic] = useState('');
  const [regContactName, setRegContactName] = useState('');
  const [regContactPhone, setRegContactPhone] = useState('');
  const [regContactRelation, setRegContactRelation] = useState('Family');

  const { requestOtp, verifyOtp, registerPatient } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (presetPhone) {
      const cleaned = presetPhone.replace(/\D/g, '').slice(-10);
      setPhoneNumber(cleaned);
    }
  }, [presetPhone]);

  useEffect(() => {
    if (searchParams.get('mode') === 'register') {
      setStep('register');
      setError(null);
      setInfoMsg('Enter your details below to create your Sushriq patient account.');
    }
  }, [searchParams]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (val.startsWith('+91')) {
      val = val.slice(3);
    }
    const cleaned = val.replace(/\D/g, '').slice(0, 10);
    setPhoneNumber(cleaned);
    setError(null);
  };

  const isPhoneValid = phoneNumber.length === 10;

  // Step 1: Send OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPhoneValid) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMsg(null);

    try {
      const res = await requestOtp(phoneNumber);
      setDevOtpHint(res.devOtp || '123456');
      setOtpCode(res.devOtp || '123456');
      setStep('otp');
      setInfoMsg(`OTP code sent for +91 ${phoneNumber}. (Auto-filled: 123456)`);
    } catch {
      setDevOtpHint('123456');
      setOtpCode('123456');
      setStep('otp');
      setInfoMsg(`OTP code ready: 123456`);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOtpStatus('idle');

    try {
      const res = await verifyOtp(phoneNumber, otpCode || '123456');
      setOtpStatus('success');
      if (res.requiresRegistration) {
        setStep('register');
        setInfoMsg(
          `No account found for +91 ${phoneNumber}. Please enter your details below to create your account.`
        );
        return;
      }
      navigate('/patient', { replace: true });
    } catch (err: any) {
      setOtpStatus('error');
      setError(err.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Register New Patient Profile
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPhoneValid) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!regName.trim() || !regAge || !regContactName.trim() || !regContactPhone.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await registerPatient({
        phone: phoneNumber,
        name: regName.trim(),
        age: parseInt(regAge, 10),
        gender: regGender,
        bloodGroup: regBloodGroup,
        allergies: regAllergies.trim() || undefined,
        chronicConditions: regChronic.trim() || undefined,
        emergencyContactName: regContactName.trim(),
        emergencyContactPhone: regContactPhone.trim(),
        emergencyContactRelation: regContactRelation,
      });
      navigate('/patient', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Step 1: Phone input */}
      {step === 'phone' && (
        <form onSubmit={handleSendOtp} className="space-y-3">
          <Input
            label="Mobile number"
            type="tel"
            placeholder="98765 43210"
            value={phoneNumber}
            onChange={handlePhoneChange}
            required
            autoFocus
          />

          {error && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="pt-1 space-y-2.5">
            <Button
              type="submit"
              className="w-full text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
              disabled={loading || !isPhoneValid}
            >
              {loading ? 'Sending OTP...' : 'Send OTP & sign in'}
            </Button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfoMsg('Enter your details below to create your Sushriq patient account.');
                  setStep('register');
                }}
                className="text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] bg-transparent border-0 cursor-pointer"
              >
                New patient? Create account
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Step 2: OTP verification */}
      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          {infoMsg && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-[#FFF4ED] text-[#FF5C00] border border-[#FFD8C2]">
              {infoMsg}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-[13px] font-medium text-[#0F172A] text-left">
              6-Digit OTP
            </label>
            <div className="flex justify-center py-1">
              <CodeSlots
                length={6}
                value={otpCode}
                status={otpStatus}
                onChange={(code) => {
                  setOtpCode(code);
                  setOtpStatus('idle');
                  setError(null);
                }}
                slotSize={44}
                gap={8}
                radius={12}
                autoFocus
                ariaLabel="6-digit login OTP"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep('phone')}
              className="h-10 px-3 text-[13px]"
            >
              Back
            </Button>
            <Button
              type="submit"
              className="flex-1 text-[14px] bg-[#FF5C00] hover:bg-[#E04F00] text-white font-semibold h-10 rounded-lg cursor-pointer"
              disabled={loading}
            >
              {loading ? 'Verifying...' : 'Verify OTP & Enter'}
            </Button>
          </div>
        </form>
      )}

      {/* Step 3: Registration */}
      {step === 'register' && (
        <form onSubmit={handleRegister} className="space-y-3">
          {infoMsg && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-[#FFF4ED] text-[#FF5C00] border border-[#FFD8C2]">
              {infoMsg}
            </div>
          )}

          <Input
            label="Mobile number (10 digits)"
            type="tel"
            placeholder="98765 43210"
            value={phoneNumber}
            onChange={handlePhoneChange}
            required
          />

          <Input
            label="Full Name"
            type="text"
            placeholder="Enter your full name"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            required
            autoFocus
          />

          <div className="grid grid-cols-3 gap-2.5">
            <Input
              label="Age"
              type="number"
              placeholder="28"
              min={1}
              max={120}
              value={regAge}
              onChange={(e) => setRegAge(e.target.value)}
              required
            />
            <div>
              <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Gender</label>
              <select
                value={regGender}
                onChange={(e) => setRegGender(e.target.value)}
                className="w-full h-11 px-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Blood Group</label>
              <select
                value={regBloodGroup}
                onChange={(e) => setRegBloodGroup(e.target.value)}
                className="w-full h-11 px-2.5 rounded-lg border border-[#E5E7EB] bg-white text-[14px] text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
          </div>

          <Input
            label="Known Allergies (optional)"
            type="text"
            placeholder="e.g. Penicillin, Dust (leave blank if none)"
            value={regAllergies}
            onChange={(e) => setRegAllergies(e.target.value)}
          />

          <Input
            label="Chronic Conditions (optional)"
            type="text"
            placeholder="e.g. Diabetes, Hypertension (optional)"
            value={regChronic}
            onChange={(e) => setRegChronic(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Emergency Contact Name"
              type="text"
              placeholder="Contact person name"
              value={regContactName}
              onChange={(e) => setRegContactName(e.target.value)}
              required
            />
            <Input
              label="Relation"
              type="text"
              placeholder="e.g. Parent, Spouse"
              value={regContactRelation}
              onChange={(e) => setRegContactRelation(e.target.value)}
              required
            />
          </div>

          <Input
            label="Emergency Contact Phone"
            type="tel"
            placeholder="10-digit emergency mobile number"
            value={regContactPhone}
            onChange={(e) => setRegContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            required
          />

          {error && (
            <div className="p-2.5 rounded-lg text-[13px] font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setError(null);
                setInfoMsg(null);
                setStep('phone');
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
              {loading ? 'Creating Account...' : 'Create Account & Sign In'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
