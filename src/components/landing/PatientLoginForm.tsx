import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

interface PatientLoginFormProps {
  presetPhone?: string;
}

export const PatientLoginForm: React.FC<PatientLoginFormProps> = ({ presetPhone = '' }) => {
  const [phoneNumber, setPhoneNumber] = useState(presetPhone);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [step, setStep] = useState<'phone' | 'otp' | 'register'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Registration Form State
  const [regName, setRegName] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regAllergies, setRegAllergies] = useState('');
  const [regChronic, setRegChronic] = useState('');
  const [regContactName, setRegContactName] = useState('');
  const [regContactPhone, setRegContactPhone] = useState('');
  const [regContactRelation, setRegContactRelation] = useState('Spouse');

  const { requestOtp, verifyOtp, registerPatient } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (presetPhone) {
      const cleaned = presetPhone.replace(/\D/g, '').slice(-10);
      setPhoneNumber(cleaned);
    }
  }, [presetPhone]);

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
  const formattedFullPhone = `+91 ${phoneNumber.slice(0, 5)} ${phoneNumber.slice(5)}`;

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
      setDevOtpHint(res.devOtp || null);
      setStep('otp');
      setInfoMsg(`OTP code generated for +91 ${phoneNumber}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to generate verification OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await verifyOtp(phoneNumber, otpCode);
      if (res.requiresRegistration) {
        setStep('register');
        setInfoMsg('Mobile number verified. Please complete your patient profile.');
        return;
      }
      navigate('/patient', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Register New Patient
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regAge || !regContactName.trim() || !regContactPhone.trim()) {
      setError('Please complete all required fields.');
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
        allergies: regAllergies.trim(),
        chronicConditions: regChronic.trim(),
        emergencyContactName: regContactName.trim(),
        emergencyContactPhone: regContactPhone.trim(),
        emergencyContactRelation: regContactRelation.trim(),
      });
      navigate('/patient', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Failed to complete registration.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 font-sans text-left">
      {/* Step 1: Mobile Phone Entry */}
      {step === 'phone' && (
        <form onSubmit={handleSendOtp} className="space-y-3">
          <div>
            <label className="text-13 text-muted block mb-1">Mobile number</label>
            <div className="flex rounded-md border border-border bg-canvas focus-within:ring-2 focus-within:ring-accent/20 focus-within:border-accent">
              <span className="inline-flex items-center px-3 text-13 text-muted border-r border-border bg-surface rounded-l-md font-medium select-none">
                +91
              </span>
              <input
                type="tel"
                placeholder="98765 43210"
                value={phoneNumber}
                onChange={handlePhoneChange}
                maxLength={10}
                className="w-full h-11 px-3 text-14 bg-transparent text-ink placeholder:text-muted focus:outline-none"
                autoFocus
              />
            </div>
            <span className="text-11 text-muted block mt-1">
              Enter 10-digit mobile number for local OTP verification.
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-lg text-12 font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="pt-1">
            <Button
              type="submit"
              className="w-full text-14"
              disabled={!isPhoneValid || loading}
            >
              {loading ? 'Sending code...' : 'Send OTP & sign in'}
            </Button>
          </div>
        </form>
      )}

      {/* Step 2: 6-Digit OTP Entry */}
      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <div className="flex items-center justify-between text-13">
            <span className="text-muted">Code sent to:</span>
            <span className="font-medium text-ink">{formattedFullPhone}</span>
          </div>

          {infoMsg && (
            <div className="p-3 rounded-lg text-12 font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
              {infoMsg}
            </div>
          )}

          {devOtpHint && (
            <div className="p-2.5 rounded-lg text-12 bg-blue-50 border border-blue-200 text-blue-900 flex items-center justify-between">
              <span>
                <strong>DEV OTP:</strong> <code className="font-mono font-bold text-accent text-14">{devOtpHint}</code>
              </span>
              <button
                type="button"
                onClick={() => setOtpCode(devOtpHint)}
                className="text-11 text-accent font-medium hover:underline cursor-pointer"
              >
                Auto-fill
              </button>
            </div>
          )}

          <div>
            <label className="text-13 text-muted block mb-1">Enter 6-digit verification code</label>
            <input
              type="text"
              placeholder="000000"
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError(null);
              }}
              maxLength={6}
              className="w-full h-11 text-center font-mono tracking-widest text-18 font-semibold rounded-md border border-border bg-canvas text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
              autoFocus
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg text-12 font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <Button
              type="submit"
              className="w-full text-14"
              disabled={otpCode.length !== 6 || loading}
            >
              {loading ? 'Verifying...' : 'Verify OTP & enter'}
            </Button>

            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setError(null);
                setInfoMsg(null);
              }}
              className="w-full py-1.5 text-13 text-muted hover:text-ink text-center cursor-pointer"
            >
              Change mobile number
            </button>
          </div>
        </form>
      )}

      {/* Step 3: Registration Profile for New Patients */}
      {step === 'register' && (
        <form onSubmit={handleRegister} className="space-y-3">
          <div className="border-b border-border pb-2">
            <h3 className="text-14 font-semibold text-ink">New patient registration</h3>
            <p className="text-12 text-muted">Complete profile for mobile +91 {phoneNumber}</p>
          </div>

          {infoMsg && (
            <div className="p-2.5 rounded-lg text-12 bg-blue-50 text-blue-900 border border-blue-200">
              {infoMsg}
            </div>
          )}

          <Input
            label="Full name"
            placeholder="e.g. Ramesh Kumar"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Age"
              type="number"
              placeholder="Years"
              value={regAge}
              onChange={(e) => setRegAge(e.target.value)}
              required
            />
            <div>
              <label className="text-13 text-muted block mb-1">Blood group</label>
              <select
                value={regBloodGroup}
                onChange={(e) => setRegBloodGroup(e.target.value)}
                className="w-full h-11 px-3 text-13 rounded-md border border-border bg-canvas text-ink focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Known drug allergies (comma separated)"
            placeholder="e.g. Penicillin, Sulfa"
            value={regAllergies}
            onChange={(e) => setRegAllergies(e.target.value)}
          />

          <div className="border-t border-border pt-3 space-y-2">
            <span className="text-12 font-medium text-ink block">Emergency contact (Next of Kin)</span>
            <Input
              label="Contact person name"
              placeholder="e.g. Sunita Kumar (Wife)"
              value={regContactName}
              onChange={(e) => setRegContactName(e.target.value)}
              required
            />
            <Input
              label="Contact mobile number"
              placeholder="10-digit mobile"
              value={regContactPhone}
              onChange={(e) => setRegContactPhone(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg text-12 font-medium bg-red-50 text-red-800 border border-red-200">
              {error}
            </div>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              className="w-full text-14"
              disabled={loading}
            >
              {loading ? 'Creating account...' : 'Create account & sign in'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
