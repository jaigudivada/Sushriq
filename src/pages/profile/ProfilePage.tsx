import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { authApi, consultationApi, patientApi } from '../../lib/api';
import { EmergencyQrCard } from '../../components/patient/EmergencyQrCard';
import { User, Key, Video } from 'lucide-react';

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user, patient: authPatient } = useAuth();
  const [patientProfile, setPatientProfile] = useState<any | null>(authPatient || null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [callHistory, setCallHistory] = useState<any[]>([]);
  const [loadingCalls, setLoadingCalls] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'patient') return;
    let cancelled = false;
    patientApi
      .getMe()
      .then((p) => {
        if (!cancelled && p) setPatientProfile(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (!user || (user.role !== 'patient' && user.role !== 'doctor')) return;
    let cancelled = false;
    setLoadingCalls(true);
    consultationApi
      .getMyCallHistory()
      .then((list) => {
        if (!cancelled) setCallHistory(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCalls(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      await authApi.changePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setMessage({ type: 'success', text: 'Password updated successfully.' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to update password.' });
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <PageContainer roleName="Profile">
        <div className="text-center py-20 text-13 text-[#1E293B]">
          No active profile session found.
        </div>
      </PageContainer>
    );
  }

  const initials = user.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2);

  const formatDuration = (secs: number) => {
    if (!secs || secs <= 0) return '0s';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <PageContainer roleName="My Profile">
      <div className="max-w-2xl mx-auto space-y-6 font-sans text-left">
        <div className="flex items-center gap-4 border-b border-[#E8ECF3] pb-6">
          <div className="w-14 h-14 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[#0F172A] flex items-center justify-center text-18 font-bold">
            {initials}
          </div>
          <div>
            <h1 className="text-18 font-semibold text-[#0F172A]">{user.name}</h1>
            <p className="text-13 text-[#1E293B] capitalize">{user.role.replace('_', ' ')} Account</p>
            {user.email && <p className="text-12 text-[#334155]">{user.email}</p>}
          </div>
        </div>

        {message && (
          <div
            className={`p-3 rounded-lg text-13 ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Account Details (Read-only) */}
        <Card className="bg-white border-[#E8ECF3]">
          <CardContent className="p-5 space-y-3">
            <h2 className="text-14 font-semibold text-[#0F172A] flex items-center gap-2">
              <User className="w-4 h-4 text-[#2563EB]" />
              <span>Identity Profile</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-13 pt-2">
              <div>
                <span className="text-[#334155] block text-12">User ID</span>
                <span className="font-mono text-xs text-[#0F172A]">{user.id}</span>
              </div>
              <div>
                <span className="text-[#334155] block text-12">System Role</span>
                <span className="capitalize font-medium text-[#0F172A]">{user.role.replace('_', ' ')}</span>
              </div>
              {user.email && (
                <div>
                  <span className="text-[#334155] block text-12">Email</span>
                  <span className="text-[#0F172A]">{user.email}</span>
                </div>
              )}
              {user.phone && (
                <div>
                  <span className="text-[#334155] block text-12">Mobile Phone</span>
                  <span className="text-[#0F172A]">{user.phone}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Emergency Access QR Card (Patient only, auto-synced on every sign-in) */}
        {user.role === 'patient' && (patientProfile || authPatient) && (
          <EmergencyQrCard patient={patientProfile || authPatient} user={user} />
        )}

        {/* Video Call History (Patient & Doctor only, scoped to current user) */}
        {(user.role === 'patient' || user.role === 'doctor') && (
          <Card className="bg-white border-[#E8ECF3]">
            <CardContent className="p-5 space-y-4">
              <h2 className="text-[14px] font-semibold text-[#0F172A] flex items-center gap-2">
                <Video className="w-4 h-4 text-[#2563EB]" />
                <span>{t('profile.callHistoryTitle')} ({callHistory.length})</span>
              </h2>

              {loadingCalls ? (
                <p className="text-[13px] text-[#1E293B]">{t('common.loading')}</p>
              ) : callHistory.length === 0 ? (
                <p className="text-[13px] text-[#1E293B]">
                  {t('profile.noCallHistory')}
                </p>
              ) : (
                <div className="divide-y divide-[#E8ECF3] border border-[#E8ECF3] rounded-lg">
                  {callHistory.map((call) => (
                    <div key={call.id} className="p-3.5 space-y-1.5 text-13">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">
                          {user.role === 'doctor'
                            ? `Patient: ${call.patientName}`
                            : `Doctor: ${call.doctorName}`}
                        </span>
                        {(() => {
                          const displayStatus =
                            call.status === 'declined'
                              ? 'declined'
                              : call.status === 'missed'
                              ? 'missed'
                              : 'accepted';
                          return (
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize border ${
                                displayStatus === 'accepted'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : displayStatus === 'declined'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {displayStatus}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="text-[12px] text-[#1E293B] flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>
                          Start: {call.startedAt ? new Date(call.startedAt).toLocaleString() : '—'}
                        </span>
                        {call.endedAt && (
                          <span>End: {new Date(call.endedAt).toLocaleString()}</span>
                        )}
                        <span>Duration: {formatDuration(call.durationSeconds)}</span>
                      </div>
                      {call.prescription && (
                        <div className="mt-1.5 p-2.5 rounded bg-[#F8FAFC] border border-[#E8ECF3] text-[12px] space-y-0.5">
                          <div className="font-medium text-[#0F172A]">
                            Prescription {call.prescription.rxNumber}: {call.prescription.diagnosis}
                          </div>
                          <div className="text-[#1E293B]">
                            {(call.prescription.medications || [])
                              .map((m: any) => `${m.name} ${m.dosage} (${m.frequency})`)
                              .join('; ')}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Change Password Form (For Staff) */}
        {user.role !== 'patient' && (
          <Card className="bg-white border-[#E8ECF3]">
            <CardContent className="p-5 space-y-4">
              <h2 className="text-14 font-semibold text-[#0F172A] flex items-center gap-2">
                <Key className="w-4 h-4 text-[#2563EB]" />
                <span>Change Account Password</span>
              </h2>

              <form onSubmit={handleUpdatePassword} className="space-y-3">
                <div>
                  <label className="text-12 font-medium text-[#0F172A] block mb-1">
                    New Password *
                  </label>
                  <Input
                    type="password"
                    placeholder="Min 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </div>

                <div>
                  <label className="text-12 font-medium text-[#0F172A] block mb-1">
                    Confirm New Password *
                  </label>
                  <Input
                    type="password"
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </div>

                <Button type="submit" variant="primary" size="sm" disabled={loading}>
                  {loading ? 'Updating Password...' : 'Update Password'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
