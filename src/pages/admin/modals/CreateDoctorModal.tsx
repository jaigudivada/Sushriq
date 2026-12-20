import React, { useState } from 'react';
import { staffApi } from '../../../lib/api';
import { isValidEmail } from '../../../lib/patientIdentity';
import { Button } from '../../../components/ui/Button';

interface CreateDoctorModalProps {
  hospitalId: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const CreateDoctorModal: React.FC<CreateDoctorModalProps> = ({
  hospitalId,
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    specialty: 'General Medicine',
    qualifications: 'MBBS, MD',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        role: 'doctor',
        hospitalId,
        specialty: formData.specialty,
        qualifications: formData.qualifications,
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create doctor account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-left">
        <div className="flex justify-between items-center border-b border-[#E8ECF3] pb-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Add Physician to Roster</h2>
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
              Physician Full Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Dr. Rajesh Kumar"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Medical Specialty *
            </label>
            <input
              type="text"
              placeholder="e.g. Interventional Cardiology"
              value={formData.specialty}
              onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Qualifications
            </label>
            <input
              type="text"
              placeholder="e.g. DM, MD, MBBS"
              value={formData.qualifications}
              onChange={(e) => setFormData({ ...formData, qualifications: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Official Email Address *
            </label>
            <input
              type="email"
              placeholder="e.g. dr.rajesh@apollo.demo"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Initial Password *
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
              {loading ? 'Creating...' : 'Add Physician'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
