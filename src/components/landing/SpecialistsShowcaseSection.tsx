import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Video } from 'lucide-react';
import { doctorApi } from '../../lib/api';
import GlideSelect from '../ui/GlideSelect';

interface SpecialistPreview {
  id: string;
  name: string;
  specialty: string;
  qualifications: string;
  hospitalAffiliation: string;
  city: string;
  yearsExp: number;
  consultFee: number;
  isOnline: boolean;
}

const FALLBACK_SPECIALISTS: SpecialistPreview[] = [
  {
    id: 'doc-1',
    name: 'Dr. Vikramaditya Reddy',
    specialty: 'Interventional Cardiology',
    qualifications: 'MBBS, MD, DM (Cardiology)',
    hospitalAffiliation: 'Apollo Health City',
    city: 'Hyderabad',
    yearsExp: 18,
    consultFee: 750,
    isOnline: true,
  },
  {
    id: 'doc-2',
    name: 'Dr. Shalini Rao',
    specialty: 'Pediatric Neurology',
    qualifications: 'MBBS, MD, DM (Neurology)',
    hospitalAffiliation: 'Apollo Health City',
    city: 'Bengaluru',
    yearsExp: 14,
    consultFee: 700,
    isOnline: true,
  },
  {
    id: 'doc-3',
    name: 'Dr. Aniruddha Sen',
    specialty: 'Medical Oncology',
    qualifications: 'MBBS, MD, DM (Oncology)',
    hospitalAffiliation: 'Fortis Healthcare',
    city: 'Mumbai',
    yearsExp: 21,
    consultFee: 900,
    isOnline: true,
  },
  {
    id: 'doc-4',
    name: 'Dr. Meera Krishnan',
    specialty: 'Rheumatology & Autoimmune',
    qualifications: 'MBBS, MD (Medicine)',
    hospitalAffiliation: 'Fortis Healthcare',
    city: 'Delhi-NCR',
    yearsExp: 12,
    consultFee: 650,
    isOnline: false,
  },
];

export const SpecialistsShowcaseSection: React.FC = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState<SpecialistPreview[]>(FALLBACK_SPECIALISTS);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');

  useEffect(() => {
    let active = true;
    doctorApi
      .getDirectory()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setDoctors(list);
        }
      })
      .catch(() => {
        // Keep fallback specialists if local API is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty).filter(Boolean)));
    return ['All', ...unique];
  }, [doctors]);

  const visibleDoctors = useMemo(() => {
    const filtered =
      selectedSpecialty === 'All'
        ? doctors
        : doctors.filter((d) => d.specialty === selectedSpecialty);
    return filtered.slice(0, 4);
  }, [doctors, selectedSpecialty]);

  return (
    <section className="bg-[#F8FAFC] border-y border-[#E5E7EB]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-8">
        {/* Section Header + Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-left">
            <h2 className="text-[22px] sm:text-[26px] font-bold text-[#0F172A] tracking-tight">
              Our Top Specialists
            </h2>
            <p className="text-[15px] text-[#334155]">
              Connect with verified metro super-specialists from any city via encrypted video.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-[220px]">
              <GlideSelect
                value={selectedSpecialty}
                onChange={(val) => setSelectedSpecialty(val)}
                options={specialties.map((s) => ({
                  value: s,
                  label: s === 'All' ? 'Specialty: All' : s,
                }))}
                ariaLabel="Filter specialists by specialty"
                size="md"
                menuWidth={240}
              />
            </div>

            <Link
              to="/live-consulting"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#FF5C00] hover:text-[#E04F00] no-underline whitespace-nowrap"
            >
              <span>View All Doctors</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Specialist Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-5">
          {visibleDoctors.map((doc) => {
            const initials =
              doc.name
                .replace('Dr. ', '')
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('') || 'DR';

            return (
              <div
                key={doc.id}
                className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex flex-col justify-between gap-4 shadow-xs text-left"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[12px] font-medium bg-[#F1F5F9] text-[#0F172A] leading-snug">
                      {doc.specialty}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
                        doc.isOnline
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-[#64748B]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          doc.isOnline ? 'bg-emerald-600' : 'bg-[#64748B]'
                        }`}
                      />
                      {doc.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#FFF4ED] border border-[#FFD8C2] text-[#FF5C00] font-bold text-[15px] flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                        {doc.name}
                      </h3>
                      <p className="text-[13px] text-[#334155] mt-0.5 line-clamp-2">
                        {doc.qualifications}
                      </p>
                      <p className="text-[12px] font-medium text-[#64748B] mt-1">
                        {doc.yearsExp}+ Years Experience
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#F1F5F9]">
                  <div className="flex items-center gap-1.5 text-[13px] text-[#334155]">
                    <Building2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    <span className="truncate">
                      {doc.hospitalAffiliation}, {doc.city}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/live-consulting')}
                      className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13px] font-medium cursor-pointer transition-colors"
                    >
                      ₹{doc.consultFee.toLocaleString('en-IN')} Fee
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/live-consulting')}
                      className="h-9 px-2.5 rounded-lg bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[13px] font-semibold cursor-pointer border-0 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Consult</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
