import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Chip } from '../../../components/ui/Chip';
import { Dialog } from '../../../components/ui/Dialog';
import { Input } from '../../../components/ui/Input';
import GlideSelect from '../../../components/ui/GlideSelect';
import { adminUsersApi } from '../../../lib/api';
import { isValidEmail, isValidMobile10, sanitizeMobile10 } from '../../../lib/patientIdentity';
import { useAuth } from '../../../context/AuthContext';
import { Search, Plus, Eye, Edit2, Key, Trash2, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface AllUsersManagementProps {
  hospitals: any[];
}

const ROLE_FILTERS = [
  { id: 'all', label: 'All roles' },
  { id: 'patient', label: 'Patients' },
  { id: 'doctor', label: 'Doctors' },
  { id: 'receptionist', label: 'Receptionists' },
  { id: 'hospital_admin', label: 'Hospital Admins' },
  { id: 'ambulance_provider', label: 'Ambulance Providers' },
  { id: 'main_admin', label: 'Main Admins' },
];

export const AllUsersManagement: React.FC<AllUsersManagementProps> = ({ hospitals }) => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [viewUser, setViewUser] = useState<any | null>(null);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Create / Edit Form State
  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<any>('hospital_admin');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPassword, setFormPassword] = useState('Sushriq#Temp2026!');
  const [formHospitalId, setFormHospitalId] = useState('');
  const [formCity, setFormCity] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [list, logs] = await Promise.all([
        adminUsersApi.listAll(roleFilter, search),
        adminUsersApi.getAuditLogs(),
      ]);
      setUsers(list);
      setAuditLogs(logs);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to load users.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [roleFilter, search]);

  const openCreate = () => {
    setFormName('');
    setFormRole('hospital_admin');
    setFormEmail('');
    setFormPhone('');
    setFormPassword('Sushriq#Temp2026!');
    setFormHospitalId(hospitals[0]?.id || '');
    setFormCity('');
    setCreateOpen(true);
  };

  const openEdit = (u: any) => {
    setEditUser(u);
    setFormName(u.name || '');
    setFormRole(u.role || 'patient');
    setFormEmail(u.email || '');
    setFormPhone(u.phone || '');
    setFormHospitalId(u.hospitalId || '');
    setFormCity(u.city || '');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setConfirmAction({
      title: 'Confirm create user',
      message: `Create new ${formRole.replace('_', ' ')} account for "${formName.trim()}"? This action will be recorded in the audit log.`,
      confirmLabel: 'Create user',
      onConfirm: async () => {
        await adminUsersApi.createUser({
          name: formName.trim(),
          role: formRole,
          email: formEmail.trim() || undefined,
          phone: formPhone.trim() || undefined,
          password: formPassword,
          hospitalId: formHospitalId || undefined,
          city: formCity.trim() || undefined,
        });
        setCreateOpen(false);
        setFeedback({ type: 'success', text: `Created account for ${formName.trim()}.` });
        await loadData();
      },
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser || !formName.trim()) return;
    if (formEmail.trim() && !isValidEmail(formEmail)) {
      setFeedback({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (formPhone.trim() && !isValidMobile10(formPhone)) {
      setFeedback({ type: 'error', text: 'Please enter a valid 10-digit mobile number (digits only).' });
      return;
    }
    setConfirmAction({
      title: 'Confirm update user',
      message: `Save profile changes for "${formName.trim()}"? This action will be recorded in the audit log.`,
      confirmLabel: 'Save changes',
      onConfirm: async () => {
        await adminUsersApi.updateUser(editUser.id, {
          name: formName.trim(),
          role: formRole,
          email: formEmail.trim() || undefined,
          phone: formPhone.trim() || undefined,
          hospitalId: formHospitalId || null,
          city: formCity.trim() || null,
        });
        setEditUser(null);
        setFeedback({ type: 'success', text: `Updated ${formName.trim()}.` });
        await loadData();
      },
    });
  };

  const requestToggleStatus = (u: any) => {
    if (currentUser?.id === u.id) {
      setFeedback({ type: 'error', text: 'You cannot deactivate your own Main Admin account.' });
      return;
    }
    const nextAction = u.status === 'active' ? 'deactivate' : 'activate';
    setConfirmAction({
      title: `Confirm ${nextAction} user`,
      message: `Are you sure you want to ${nextAction} "${u.name}" (${u.role.replace('_', ' ')})?`,
      confirmLabel: nextAction === 'deactivate' ? 'Deactivate' : 'Activate',
      onConfirm: async () => {
        await adminUsersApi.toggleStatus(u.id, u.name);
        setFeedback({ type: 'success', text: `User "${u.name}" ${nextAction}d.` });
        await loadData();
      },
    });
  };

  const requestResetCredentials = (u: any) => {
    setConfirmAction({
      title: 'Confirm reset credentials',
      message: `Reset credentials for "${u.name}"? A new temporary password will be set (and Firebase reset email sent if applicable).`,
      confirmLabel: 'Reset credentials',
      onConfirm: async () => {
        const res = await adminUsersApi.resetCredentials(u.id, { email: u.email, name: u.name });
        setFeedback({ type: 'success', text: res.message });
        await loadData();
      },
    });
  };

  const requestDeleteUser = (u: any) => {
    if (currentUser?.id === u.id) {
      setFeedback({ type: 'error', text: 'You cannot delete your own Main Admin account.' });
      return;
    }
    setConfirmAction({
      title: 'Confirm delete user',
      message: `Permanently delete "${u.name}" (${u.role.replace('_', ' ')})? This action cannot be undone and will be logged.`,
      confirmLabel: 'Delete user',
      onConfirm: async () => {
        await adminUsersApi.deleteUser(u.id, u.name);
        setFeedback({ type: 'success', text: `Deleted user "${u.name}".` });
        await loadData();
      },
    });
  };

  const executeConfirmed = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Action failed.' });
      setConfirmAction(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">All Platform Users</h2>
          <p className="text-xs text-[#1E293B]">
            Manage patients, doctors, receptionists, hospital admins, ambulance providers, and system admins.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4 mr-1" />
          Create User
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-[13px] flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline bg-transparent border-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search + Role Filter Chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155]" />
          <input
            type="text"
            placeholder="Search by name, email, phone, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-4 text-[13px] rounded-lg border border-[#E8ECF3] bg-white text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {ROLE_FILTERS.map((rf) => (
            <Chip key={rf.id} active={roleFilter === rf.id} onClick={() => setRoleFilter(rf.id)}>
              {rf.label}
            </Chip>
          ))}
        </div>
      </div>

      {/* Users List */}
      {loading ? (
        <Card className="p-8 text-center text-xs text-[#1E293B]">Loading platform users...</Card>
      ) : users.length === 0 ? (
        <Card className="p-8 text-center text-xs text-[#1E293B]">No users match your filter.</Card>
      ) : (
        <div className="divide-y divide-black/6 border border-white/60 rounded-2xl bg-white/55 backdrop-blur-md shadow-sm">
          {users.map((u) => {
            const isSelf = currentUser?.id === u.id;
            return (
              <div
                key={u.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#0F172A]">{u.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E8ECF3] text-[#1E293B] capitalize">
                      {u.role.replace('_', ' ')}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium capitalize ${
                        u.status === 'inactive'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {u.status || 'active'}
                    </span>
                    {isSelf && (
                      <span className="text-[11px] text-[#2563EB] font-medium">(You)</span>
                    )}
                  </div>
                  <div className="text-[12px] text-[#1E293B]">
                    {u.email || 'No email'} &middot; {u.phone || 'No phone'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setViewUser(u)}>
                    <Eye className="w-3.5 h-3.5 mr-1" />
                    Details
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => openEdit(u)}>
                    <Edit2 className="w-3.5 h-3.5 mr-1" />
                    Edit
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => requestResetCredentials(u)}>
                    <Key className="w-3.5 h-3.5 mr-1" />
                    Reset
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isSelf}
                    onClick={() => requestToggleStatus(u)}
                    title={isSelf ? 'Cannot deactivate your own account' : undefined}
                  >
                    {u.status === 'inactive' ? 'Activate' : 'Deactivate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isSelf}
                    onClick={() => requestDeleteUser(u)}
                    className="text-red-700"
                    title={isSelf ? 'Cannot delete your own account' : undefined}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Audit Log */}
      <div className="space-y-2 pt-4 border-t border-[#E8ECF3]">
        <h3 className="text-[14px] font-semibold text-[#0F172A]">
          Recent Admin Audit Log ({auditLogs.length})
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#1E293B]">No admin user management actions logged yet.</p>
        ) : (
          <div className="divide-y divide-black/6 border border-white/60 rounded-2xl bg-white/55 backdrop-blur-md shadow-sm max-h-64 overflow-y-auto">
            {auditLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="px-4 py-2.5 text-[12px] flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#0F172A]">{log.action}</span> &middot;{' '}
                  <span className="text-[#1E293B]">{log.targetLabel}</span>{' '}
                  <span className="text-[#334155]">by {log.actorName}</span>
                </div>
                <span className="text-[11px] text-[#334155] shrink-0">
                  {log.at ? new Date(log.at).toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* View User Details Modal */}
      <Dialog isOpen={Boolean(viewUser)} onClose={() => setViewUser(null)} title="User Account Details">
        {viewUser && (
          <div className="space-y-2 text-[13px] text-left">
            <p><strong>ID:</strong> <span className="font-mono text-xs">{viewUser.id}</span></p>
            <p><strong>Name:</strong> {viewUser.name}</p>
            <p><strong>Role:</strong> {viewUser.role}</p>
            <p><strong>Status:</strong> {viewUser.status || 'active'}</p>
            <p><strong>Email:</strong> {viewUser.email || '—'}</p>
            <p><strong>Phone:</strong> {viewUser.phone || '—'}</p>
            {viewUser.hospitalId && <p><strong>Hospital ID:</strong> {viewUser.hospitalId}</p>}
            {viewUser.city && <p><strong>City:</strong> {viewUser.city}</p>}
            {viewUser.opNumber && <p><strong>OP Number:</strong> {viewUser.opNumber}</p>}
            {viewUser.specialty && <p><strong>Specialty:</strong> {viewUser.specialty}</p>}
            <div className="pt-3 flex justify-end">
              <Button size="sm" onClick={() => setViewUser(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Create / Edit User Modal */}
      <Dialog
        isOpen={createOpen || Boolean(editUser)}
        onClose={() => {
          setCreateOpen(false);
          setEditUser(null);
        }}
        title={editUser ? 'Edit User Account' : 'Create User Account'}
      >
        <form onSubmit={editUser ? handleEditSubmit : handleCreateSubmit} className="space-y-3 text-left">
          <Input label="Full Name" value={formName} onChange={(e) => setFormName(e.target.value)} required />
          <div>
            <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Role</label>
            <GlideSelect
              value={formRole}
              onChange={(val) => setFormRole(val)}
              options={[
                { value: 'patient', label: 'Patient' },
                { value: 'doctor', label: 'Doctor' },
                { value: 'receptionist', label: 'Receptionist' },
                { value: 'hospital_admin', label: 'Hospital Admin' },
                { value: 'ambulance_provider', label: 'Ambulance Provider' },
                { value: 'main_admin', label: 'Main Admin' },
              ]}
              ariaLabel="Role"
              size="lg"
              menuWidth={240}
            />
          </div>
          <Input label="Email" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
          <Input
            label="Phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            pattern="\d{10}"
            placeholder="10-digit mobile number"
            value={formPhone}
            onChange={(e) => setFormPhone(sanitizeMobile10(e.target.value))}
          />
          {!editUser && formRole !== 'patient' && (
            <Input
              label="Temporary Password"
              type="text"
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              required
            />
          )}
          <Input
            label="City (optional)"
            value={formCity}
            onChange={(e) => setFormCity(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCreateOpen(false);
                setEditUser(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">{editUser ? 'Continue' : 'Continue'}</Button>
          </div>
        </form>
      </Dialog>

      {/* Mandatory Confirmation Dialog */}
      <Dialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.title || 'Confirm Action'}
      >
        {confirmAction && (
          <div className="space-y-4 text-left">
            <p className="text-[13px] text-[#1E293B]">{confirmAction.message}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmAction(null)} disabled={confirmBusy}>
                Cancel
              </Button>
              <Button onClick={executeConfirmed} disabled={confirmBusy}>
                {confirmBusy ? 'Processing...' : confirmAction.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
