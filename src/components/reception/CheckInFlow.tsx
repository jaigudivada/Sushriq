import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import CodeSlots from '../ui/CodeSlots';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { patientApi, queueApi, staffApi, authApi } from '../../lib/api';
import { formatAbhaInput, isAbhaLike, isValidMobile10, normalizeLookupInput, normalizePhone10, sanitizeMobile10 } from '../../lib/patientIdentity';
import { UserCheck, Phone, CheckCircle2, AlertCircle, Clock, RefreshCw, UserPlus, Stethoscope } from 'lucide-react';

interface CheckInFlowProps {
  hospitalId: string;
  hospitalName: string;
  onSessionCreated?: (session: any) => void;
}

export const CheckInFlow: React.FC<CheckInFlowProps> = ({
  hospitalId,
  hospitalName,
  onSessionCreated,
}) => {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lookup status & Patient Registration State
  const [notFound, setNotFound] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAbha, setRegAbha] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regAllergies, setRegAllergies] = useState('');

  // Matched patient details (including last visit & assigned doctor)
  const [existingSession, setExistingSession] = useState<any | null>(null);
  const [currentPatient, setCurrentPatient] = useState<any | null>(null);
  const [lastVisit, setLastVisit] = useState<string | null>(null);
  const [assignedDoctor, setAssignedDoctor] = useState<string | null>(null);

  // OTP Verification State
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [devOtpHit, setDevOtpHit] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Doctor selection & OP Number generation state
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [sessionSuccess, setSessionSuccess] = useState<any | null>(null);

  useEffect(() => {
    let interval: any;
    if (cooldownSeconds > 0) {
      interval = setInterval(() => {
        setCooldownSeconds((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [cooldownSeconds]);

  // Load available active doctors for this hospital
  useEffect(() => {
    if (hospitalId) {
      staffApi.list(hospitalId, 'doctor').then((docs) => {
        setDoctors(docs);
        if (docs.length > 0) {
          setSelectedDoctorId(docs[0].id);
        }
      }).catch((err) => console.warn('Doctor list fetch error:', err));
    }
  }, [hospitalId]);

  // Normalize and lookup patient by ABHA or mobile number
  const runLookup = async () => {
    const rawQuery = phone.trim();
    const normalized = normalizeLookupInput(rawQuery);
    if (!normalized) return;

    setLoading(true);
    setError(null);
    setLookupError(null);
    setNotFound(false);
    setShowRegisterForm(false);
    setExistingSession(null);
    setCurrentPatient(null);
    setLastVisit(null);
    setAssignedDoctor(null);
    setOtpSent(false);
    setOtpVerified(false);
    setSessionSuccess(null);

    try {
      const result = await patientApi.lookupForReception(normalized);

      if (!result.patient) {
        setNotFound(true);
        return;
      }

      setCurrentPatient(result.patient);
      setLastVisit(result.lastVisit);
      setAssignedDoctor(result.assignedDoctor);
    } catch (err: any) {
      console.error('Lookup error:', err);
      setLookupError(err?.message || 'Unable to verify patient record due to a network or server error.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup();
  };

  const handleOpenRegisterForm = () => {
    const raw = phone.trim();
    setError(null);
    setNotFound(false);
    if (isAbhaLike(raw)) {
      setRegAbha(formatAbhaInput(raw));
      setRegPhone('');
    } else {
      setRegPhone(sanitizeMobile10(raw));
      setRegAbha('');
    }
    setShowRegisterForm(true);
  };

  // Trigger sending OTP
  const triggerOtpSend = async (phoneNumber: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.requestOtp(phoneNumber);
      setOtpSent(true);
      setCooldownSeconds(30);
      if (res.devOtp) {
        setDevOtpHit(res.devOtp);
        setOtpCode(res.devOtp); // Auto-fill for convenience
      }
    } catch (err: any) {
      console.error('Send OTP error:', err);
      setError(err.message || 'Failed to send OTP to patient mobile.');
    } finally {
      setLoading(false);
    }
  };

  // Handle patient registration
  const handleRegisterPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regAge.trim()) {
      setError('Please provide patient name and age.');
      return;
    }

    if (isAbhaLike(regPhone) || !isValidMobile10(regPhone)) {
      setError('Please enter a valid 10-digit mobile number (digits only).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authApi.registerPatient(
        {
          name: regName.trim(),
          phone: regPhone.trim(),
          universalHealthId: regAbha.trim() || undefined,
          age: parseInt(regAge.trim(), 10) || 28,
          gender: regGender,
          bloodGroup: regBloodGroup,
          allergies: regAllergies || undefined,
          emergencyContactName: 'Primary Contact',
          emergencyContactPhone: regPhone.trim(),
          emergencyContactRelation: 'Family',
        },
        { preserveSession: true }
      );

      setCurrentPatient(res.patient);
      setShowRegisterForm(false);
      setNotFound(false);
      setOtpVerified(true);
    } catch (err: any) {
      console.error('Register patient error:', err);
      setError(err.message || 'Failed to register patient.');
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await authApi.verifyOtp(phone.trim() || currentPatient?.phone, otpCode.trim(), {
        preserveSession: true,
      });
      if (res.requiresRegistration) {
        setShowRegisterForm(true);
        setOtpSent(false);
      } else {
        setOtpVerified(true);
        setOtpSent(false);
      }
    } catch (err: any) {
      console.error('OTP verify error:', err);
      setError('Invalid or expired code. Please enter the valid 6-digit code.');
    } finally {
      setLoading(false);
    }
  };

  // Complete check-in session creation with doctor assignment
  const handleFinalCheckIn = async () => {
    if (!currentPatient) return;

    setLoading(true);
    setError(null);

    try {
      const session = await queueApi.checkIn({
        patientId: currentPatient.id || currentPatient.user_id,
        hospitalId: hospitalId,
        doctorId: selectedDoctorId || undefined,
      });

      setSessionSuccess(session);
      if (onSessionCreated) onSessionCreated(session);
    } catch (err: any) {
      console.error('Check-in creation error:', err);
      setError(err.message || 'Failed to complete patient check-in.');
    } finally {
      setLoading(false);
    }
  };

  const doctorOptions = doctors.map((doc) => ({
    value: doc.id,
    label: `${doc.name} — ${doc.specialty || 'General'}`,
  }));

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2 text-[#0F172A]">
          <UserCheck className="w-4 h-4 text-[#2563EB]" />
          <span>Patient Check-In & Identity Verification</span>
        </CardTitle>
        <CardDescription>
          Enter patient's registered mobile number to verify identity and generate transactional OP number.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Step 1: Mobile or ABHA Search Form */}
        {!currentPatient && !otpSent && !otpVerified && !showRegisterForm && !existingSession && !sessionSuccess && (
          <form onSubmit={handleCheckPhone} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-[#334155] absolute left-3 top-3" />
                <Input
                  type="text"
                  placeholder="Mobile or ABHA number"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setNotFound(false);
                    setLookupError(null);
                  }}
                  className="pl-9 text-sm"
                  required
                />
              </div>
              <Button type="submit" variant="primary" size="sm" disabled={loading}>
                {loading ? 'Checking...' : 'Check In Patient'}
              </Button>
            </div>
            <p className="text-[11px] text-[#334155]">
              Hint: Try demo patient <span className="font-mono text-[#0F172A] font-semibold">+91 98765 43210</span> or <span className="font-mono text-[#0F172A] font-semibold">ABHA-2026-9021-4412</span>
            </p>
          </form>
        )}

        {/* Network / Server Lookup Error with Retry (never shows registration form) */}
        {lookupError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-red-700 text-xs">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{lookupError}</span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={runLookup} disabled={loading}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Retry
            </Button>
          </div>
        )}

        {/* Not Found State with explicit Register new patient button */}
        {notFound && !showRegisterForm && !lookupError && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900 font-medium">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>No patient found with this ABHA/mobile</span>
            </div>
            <Button type="button" variant="primary" size="sm" onClick={handleOpenRegisterForm}>
              <UserPlus className="w-3.5 h-3.5 mr-1" />
              Register new patient
            </Button>
          </div>
        )}

        {/* Matched Patient Summary Card (never shows registration form) */}
        {currentPatient && !otpSent && !otpVerified && !sessionSuccess && (
          <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Existing Patient Found</span>
              </div>
              <Badge variant="outline" className="border-emerald-300 text-emerald-800 font-mono">
                {currentPatient.universalHealthId || currentPatient.universal_health_id}
              </Badge>
            </div>

            <div className="bg-white p-3 rounded-lg border border-emerald-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#1E293B]">
              <div><strong>Name:</strong> {currentPatient.name}</div>
              <div><strong>Age / Sex:</strong> {currentPatient.age ?? '—'} yrs &middot; {currentPatient.gender || '—'}</div>
              <div><strong>Mobile:</strong> <span className="font-mono">{currentPatient.phone || '—'}</span></div>
              <div><strong>ABHA:</strong> <span className="font-mono">{currentPatient.universalHealthId || currentPatient.universal_health_id || '—'}</span></div>
              <div><strong>Last Visit:</strong> {lastVisit ? new Date(lastVisit).toLocaleDateString() : 'No prior visit'}</div>
              <div><strong>Assigned Doctor:</strong> {assignedDoctor || 'Not assigned yet'}</div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCurrentPatient(null);
                  setLastVisit(null);
                  setAssignedDoctor(null);
                  setPhone('');
                  setError(null);
                }}
              >
                Search Another
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setOtpVerified(true)}
              >
                Continue to Issue OP
              </Button>
            </div>
          </div>
        )}

        {/* Error Notification */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center space-x-2 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Registration Form if Patient not found */}
        {showRegisterForm && (
          <form onSubmit={handleRegisterPatient} className="bg-[#F8FAFC] border border-[#E8ECF3] p-4 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <UserPlus className="w-4 h-4 text-[#2563EB]" />
              <span>New Patient Registration</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Full Name</label>
                <Input
                  type="text"
                  placeholder="Enter patient full name"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Age (Years)</label>
                <Input
                  type="number"
                  placeholder="Enter age in years"
                  value={regAge}
                  onChange={(e) => setRegAge(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Mobile Number</label>
                <Input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  placeholder="10-digit mobile number"
                  value={regPhone}
                  onChange={(e) => {
                    setRegPhone(sanitizeMobile10(e.target.value));
                    setError(null);
                  }}
                  className="text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">ABHA Number (optional)</label>
                <Input
                  type="text"
                  placeholder="ABHA-2026-XXXX-XXXX"
                  value={regAbha}
                  onChange={(e) => setRegAbha(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Sex</label>
                <Select
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                    { value: 'Other', label: 'Other' },
                  ]}
                  value={regGender}
                  onChange={setRegGender}
                  placeholder="Select sex..."
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Blood Group</label>
                <Select
                  options={[
                    { value: 'A+', label: 'A+' },
                    { value: 'A-', label: 'A-' },
                    { value: 'B+', label: 'B+' },
                    { value: 'B-', label: 'B-' },
                    { value: 'O+', label: 'O+' },
                    { value: 'O-', label: 'O-' },
                    { value: 'AB+', label: 'AB+' },
                    { value: 'AB-', label: 'AB-' },
                  ]}
                  value={regBloodGroup}
                  onChange={setRegBloodGroup}
                  placeholder="Select blood group..."
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[#1E293B] block mb-1">Known Allergies (comma separated)</label>
              <Input
                type="text"
                placeholder="e.g. Penicillin, Sulfa"
                value={regAllergies}
                onChange={(e) => setRegAllergies(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => { setShowRegisterForm(false); setError(null); }}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={loading}>
                {loading ? 'Creating Record...' : 'Register & Check In'}
              </Button>
            </div>
          </form>
        )}

        {/* Existing Active Visit Alert */}
        {existingSession && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between font-semibold text-amber-900">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                Existing Active Visit Found
              </span>
              <Badge variant="outline" className="border-amber-300 text-amber-800">
                {(existingSession.status || '').toUpperCase()}
              </Badge>
            </div>
            <p className="text-amber-800">
              Patient <strong>{currentPatient?.name}</strong> already has an active visit token today.
            </p>
            <div className="bg-white p-2.5 rounded-lg border border-amber-200 text-slate-700 space-y-1">
              <div><strong>OP Number:</strong> <span className="font-mono font-bold text-[#2563EB]">{existingSession.op_number || existingSession.opNumber}</span></div>
              <div><strong>Hospital:</strong> {hospitalName}</div>
              <div><strong>Status:</strong> {existingSession.status}</div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setExistingSession(null);
                setCurrentPatient(null);
                setPhone('');
              }}
            >
              Check In Another Patient
            </Button>
          </div>
        )}

        {/* Step 2: OTP Verification Form */}
        {otpSent && !otpVerified && (
          <form onSubmit={handleVerifyOtp} className="bg-blue-50/60 border border-blue-200 p-4 rounded-xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-blue-900">Enter 6-Digit Verification OTP</span>
              {devOtpHit && (
                <span className="font-mono font-bold text-xs bg-blue-100 text-[#2563EB] px-2 py-0.5 rounded border border-blue-300">
                  Dev OTP: {devOtpHit}
                </span>
              )}
            </div>
            <p className="text-[#1E293B]">
              Enter the 6-digit code delivered to patient's mobile number <strong>{phone}</strong>.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <CodeSlots
                length={6}
                value={otpCode}
                onChange={(code) => {
                  setOtpCode(code);
                  setError(null);
                }}
                slotSize={40}
                gap={6}
                radius={10}
                autoFocus
                ariaLabel="6-digit patient verification OTP"
              />
              <Button type="submit" variant="primary" size="sm" disabled={loading || otpCode.length < 6}>
                {loading ? 'Verifying...' : 'Verify OTP'}
              </Button>
            </div>
          </form>
        )}

        {/* Step 3: Doctor Selection & OP Number Generation */}
        {otpVerified && !sessionSuccess && (
          <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl space-y-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Identity Verified: {currentPatient?.name}</span>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-[#1E293B] block">
                Assign Attending Physician (OPD Queue)
              </label>
              <Select
                options={doctorOptions}
                value={selectedDoctorId}
                onChange={setSelectedDoctorId}
                placeholder="Select attending doctor..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setOtpVerified(false);
                  setCurrentPatient(null);
                  setPhone('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleFinalCheckIn}
                disabled={loading}
              >
                {loading ? 'Generating OP Number...' : 'Generate OP Number & Check In'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Success Pass */}
        {sessionSuccess && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
              <div className="flex items-center gap-2 font-bold text-emerald-900 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Patient Check-In Confirmed</span>
              </div>
              <span className="font-mono text-xs font-bold text-[#2563EB] bg-white px-2.5 py-1 rounded border border-blue-200 shadow-sm">
                {sessionSuccess.op_number || sessionSuccess.opNumber}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[#1E293B]">
              <div><strong>Patient:</strong> {sessionSuccess.patient_name || currentPatient?.name}</div>
              <div><strong>Facility:</strong> {hospitalName}</div>
              <div><strong>Assigned Doctor:</strong> {sessionSuccess.doctor_name || 'Attending Physician'}</div>
              <div><strong>Status:</strong> Checked In</div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSessionSuccess(null);
                  setCurrentPatient(null);
                  setPhone('');
                  setOtpVerified(false);
                }}
              >
                Check In Next Patient
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
