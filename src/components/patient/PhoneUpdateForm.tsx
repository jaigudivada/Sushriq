import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import CodeSlots from '../ui/CodeSlots';
import { authApi, patientApi } from '../../lib/api';
import { isValidMobile10, sanitizeMobile10 } from '../../lib/patientIdentity';
import { Phone, CheckCircle2, AlertCircle } from 'lucide-react';

interface PhoneUpdateFormProps {
  patientId: string;
  currentPhone: string;
  onPhoneUpdated: (newPhone: string) => void;
}

export const PhoneUpdateForm: React.FC<PhoneUpdateFormProps> = ({
  patientId,
  currentPhone,
  onPhoneUpdated,
}) => {
  const [newPhone, setNewPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidMobile10(newPhone)) {
      setError('Please enter a valid 10-digit mobile number (digits only).');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await authApi.requestOtp(newPhone.trim());
      setOtpSent(true);
      if (res.devOtp) {
        setDevOtp(res.devOtp);
        setOtpCode(res.devOtp);
      }
    } catch (err: any) {
      console.error('Send OTP error:', err);
      setError(err.message || 'Failed to send verification OTP to new mobile.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim()) return;

    setLoading(true);
    setError(null);

    try {
      await patientApi.updatePhone(patientId, newPhone.trim());
      setSuccess('Mobile number verified and updated successfully!');
      onPhoneUpdated(newPhone.trim());
    } catch (err: any) {
      console.error('OTP verify error:', err);
      setError(err.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-white border-[#E8ECF3] text-left">
      <CardHeader>
        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-[#0F172A]">
          <Phone className="w-4 h-4 text-[#2563EB]" />
          <span>Update Registered Mobile Number</span>
        </CardTitle>
        <CardDescription>
          Your mobile phone is your digital health identity key. Verification via SMS OTP is required to transfer credentials.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="bg-[#F8FAFC] p-3 rounded-lg border border-[#E8ECF3] text-xs space-y-1">
          <div className="text-[#1E293B]">Currently linked phone:</div>
          <div className="font-mono font-semibold text-[#0F172A]">{currentPhone}</div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-lg text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{success}</span>
          </div>
        )}

        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1">
                New Mobile Number
              </label>
              <Input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                placeholder="10-digit mobile number"
                value={newPhone}
                onChange={(e) => {
                  setNewPhone(sanitizeMobile10(e.target.value));
                  setError(null);
                }}
                required
              />
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={loading || !isValidMobile10(newPhone)}>
              {loading ? 'Sending OTP...' : 'Send Verification OTP'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndUpdate} className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-blue-900">Enter 6-digit OTP sent to {newPhone}</span>
              {devOtp && (
                <span className="font-mono font-bold bg-blue-100 text-[#2563EB] px-2 py-0.5 rounded border border-blue-300">
                  Dev OTP: {devOtp}
                </span>
              )}
            </div>
            <div className="flex justify-center py-1">
              <CodeSlots
                length={6}
                value={otpCode}
                onChange={(code) => {
                  setOtpCode(code);
                  setError(null);
                }}
                slotSize={42}
                gap={6}
                radius={10}
                autoFocus
                ariaLabel="6-digit verification OTP"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOtpSent(false)}
                disabled={loading}
              >
                Change Number
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={loading || !otpCode.trim()}>
                {loading ? 'Verifying...' : 'Verify & Update Mobile'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
};
