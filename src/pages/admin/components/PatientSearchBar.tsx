import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { patientApi } from '../../../lib/api';

interface PatientSearchBarProps {
  hospitalId: string;
  onSearch: (results: any[]) => void;
}

export const PatientSearchBar: React.FC<PatientSearchBarProps> = ({ onSearch }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;

    setLoading(true);
    try {
      const results = await patientApi.search(searchTerm.trim());
      onSearch(results);
    } catch (err) {
      console.error('Patient search error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 text-left">
      <input
        type="text"
        placeholder="Search patient by name, phone, or ABHA ID..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="flex-1 px-3 py-2 border border-[#E8ECF3] rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
      />
      <Button
        type="submit"
        variant="primary"
        size="sm"
        disabled={loading || !searchTerm.trim()}
      >
        {loading ? 'Searching...' : 'Search'}
      </Button>
    </form>
  );
};
