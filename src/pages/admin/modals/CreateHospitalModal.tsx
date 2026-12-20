import React, { useState } from 'react';
import { hospitalsApi } from '../../../lib/api';
import { isValidEmail, isValidMobile10, sanitizeMobile10 } from '../../../lib/patientIdentity';
import { Button } from '../../../components/ui/Button';

interface CreateHospitalModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export const CreateHospitalModal: React.FC<CreateHospitalModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    city: '',
    address: '',
    contactNumber: '',
    email: '',
    departments: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidMobile10(formData.contactNumber)) {
      setError('Please enter a valid 10-digit mobile number (digits only).');
      return;
    }
    if (!isValidEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const departmentsArray = formData.departments
        .split(',')
        .map((d) => d.trim())
        .filter((d) => d);

      if (departmentsArray.length === 0) {
        throw new Error('Please enter at least one department');
      }

      const generatedCode =
        formData.code.trim().toUpperCase() ||
        formData.name
          .replace(/[^a-zA-Z]/g, '')
          .slice(0, 3)
          .toUpperCase() + '-01';

      await hospitalsApi.create({
        name: formData.name.trim(),
        code: generatedCode,
        city: formData.city.trim() || 'Regional Center',
        address: formData.address.trim(),
        contactNumber: formData.contactNumber.trim(),
        email: formData.email.trim().toLowerCase(),
        departments: departmentsArray,
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create hospital');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 text-left">
        <div className="flex justify-between items-center border-b border-[#E8ECF3] pb-3">
          <h2 className="text-base font-semibold text-[#0F172A]">Create Hospital Facility</h2>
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
              Hospital Facility Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Apollo Health City"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#0F172A] mb-1">
                Facility Code
              </label>
              <input
                type="text"
                placeholder="e.g. APO-HYD-01"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#0F172A] mb-1">
                City / Region *
              </label>
              <input
                type="text"
                placeholder="e.g. Hyderabad"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Address *
            </label>
            <input
              type="text"
              placeholder="e.g. Jubilee Hills, Hyderabad"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#0F172A] mb-1">
                Contact Phone *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                placeholder="10-digit mobile number"
                value={formData.contactNumber}
                onChange={(e) => setFormData({ ...formData, contactNumber: sanitizeMobile10(e.target.value) })}
                className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-[#0F172A] mb-1">
                Official Email *
              </label>
              <input
                type="email"
                placeholder="info@apollo.demo"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#0F172A] mb-1">
              Departments (comma separated) *
            </label>
            <input
              type="text"
              placeholder="Cardiology, Pediatrics, Emergency Care"
              value={formData.departments}
              onChange={(e) => setFormData({ ...formData, departments: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8ECF3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              required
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
              {loading ? 'Creating...' : 'Register Facility'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
