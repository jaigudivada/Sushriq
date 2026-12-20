import React, { useState } from 'react';
import { staffApi } from '../../../lib/api';
import { isValidEmail } from '../../../lib/patientIdentity';
import { Button } from '../../../components/ui/Button';
import GlideSelect from '../../../components/ui/GlideSelect';

interface CreateHospitalAdminModalProps {
  hospitals: any[];
  onClose: () => void;
  onSuccess?: () => void;
}

export const CreateHospitalAdminModal: React.FC<CreateHospitalAdminModalProps> = ({
  hospitals,
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    hospitalId: hospitals[0]?.id || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.hospitalId) {
      setError('Please select a hospital facility.');
      return;
    }
    if (!isValidEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      await staffApi.create({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: 'hospital_admin',
        hospitalId: formData.hospitalId,
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create hospital administrator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-left">
        <div className="flex justify-between items-center border-b border-[#E8ECF3] pb-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Create Hospital Administrator</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Assigned Hospital Facility *
            </label>
            <GlideSelect
              value={formData.hospitalId}
              onChange={(val) => setFormData({ ...formData, hospitalId: val })}
              options={hospitals.map((h) => ({ value: h.id, label: h.name }))}
              ariaLabel="Assigned Hospital Facility"
              size="md"
              menuWidth={280}
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Admin Full Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Apollo Hospital Admin"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Official Email Address *
            </label>
            <input
              type="email"
              placeholder="e.g. admin@apollo.demo"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Temporary Initial Password *
            </label>
            <input
              type="password"
              placeholder="Min 6 characters"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
              minLength={6}
            />
          </div>

          <div className="pt-3 flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={loading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={loading}
              className="flex-1"
            >
              {loading ? 'Creating...' : 'Provision Admin'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
