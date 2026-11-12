import React, { useState } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../lib/api';
import { User, ShieldCheck, Key } from 'lucide-react';

export default function ProfilePage() {
  const { user } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
        <div className="text-center py-20 text-13 text-[#64748B]">
          No active profile session found.
        </div>
      </PageContainer>
    );
  }

  const initials = user.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2);

  return (
    <PageContainer roleName="My Profile">
      <div className="max-w-2xl mx-auto space-y-6 font-sans text-left">
        <div className="flex items-center gap-4 border-b border-[#E8ECF3] pb-6">
          <div className="w-14 h-14 rounded-lg bg-[#F8FAFC] border border-[#E8ECF3] text-[#0F172A] flex items-center justify-center text-18 font-bold">
            {initials}
          </div>
          <div>
            <h1 className="text-18 font-semibold text-[#0F172A]">{user.name}</h1>
            <p className="text-13 text-[#64748B] capitalize">{user.role.replace('_', ' ')} Account</p>
            {user.email && <p className="text-12 text-[#94A3B8]">{user.email}</p>}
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
                <span className="text-[#94A3B8] block text-12">User ID</span>
                <span className="font-mono text-xs text-[#0F172A]">{user.id}</span>
              </div>
              <div>
                <span className="text-[#94A3B8] block text-12">System Role</span>
                <span className="capitalize font-medium text-[#0F172A]">{user.role.replace('_', ' ')}</span>
              </div>
              {user.email && (
                <div>
                  <span className="text-[#94A3B8] block text-12">Email</span>
                  <span className="text-[#0F172A]">{user.email}</span>
                </div>
              )}
              {user.phone && (
                <div>
                  <span className="text-[#94A3B8] block text-12">Mobile Phone</span>
                  <span className="text-[#0F172A]">{user.phone}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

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
