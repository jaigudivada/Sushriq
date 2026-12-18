import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Clock, ShieldCheck, Stethoscope, Video, Activity, HeartHandshake } from 'lucide-react';
import { doctorApi } from '../../lib/api';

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
    <section className="bg-[#FBF7F2] border-y border-[#EFE6DA]">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
        {/* Section Header + Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-left">
            <h2 className="text-[24px] sm:text-[30px] font-bold text-[#0B2A4A] tracking-tight">
              Our Top Specialists
            </h2>
            <p className="text-[14px] text-[#475569]">
              Connect with verified metro super-specialists from any city via encrypted video.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter specialists by specialty"
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="h-10 px-3.5 rounded-lg border border-[#CBD5E1] bg-white text-[13px] font-medium text-[#0F172A] focus:outline-none focus:border-[#0B4F93]"
            >
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'Specialty: All' : s}
                </option>
              ))}
            </select>

            <Link
              to="/live-consulting"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#FF5C00] hover:text-[#E04F00] no-underline"
            >
              <span>View All Doctors</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Specialist Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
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
                className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-md transition-shadow text-left relative"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#334155] text-white truncate max-w-[175px]">
                      {doc.specialty}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        doc.isOnline
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          doc.isOnline ? 'bg-emerald-600' : 'bg-slate-400'
                        }`}
                      />
                      {doc.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0B4F93] font-bold text-[16px] flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-[#0B2A4A] leading-snug">
                        {doc.name}
                      </h3>
                      <p className="text-[12px] text-[#475569] mt-0.5 line-clamp-2">
                        {doc.qualifications}
                      </p>
                      <p className="text-[12px] font-medium text-[#0F172A] mt-1">
                        {doc.yearsExp}+ Years Experience
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#F1F5F9]">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#475569]">
                    <Building2 className="w-3.5 h-3.5 text-[#0B4F93] shrink-0" />
                    <span className="truncate">
                      {doc.hospitalAffiliation}, {doc.city}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/live-consulting')}
                      className="h-9 px-2.5 rounded-lg border border-[#0B4F93] text-[#0B4F93] hover:bg-[#EFF6FF] text-[12px] font-semibold cursor-pointer bg-white transition-colors"
                    >
                      ₹{doc.consultFee} Fee
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/live-consulting')}
                      className="h-9 px-2.5 rounded-lg bg-[#0B4F93] hover:bg-[#083B70] text-white text-[12px] font-semibold cursor-pointer border-0 inline-flex items-center justify-center gap-1.5 transition-colors"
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

      {/* Deep-Blue Impact Metrics Strip */}
      <div className="bg-[#0B4F93] text-white">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 text-center">
          <div className="space-y-1">
            <ShieldCheck className="w-6 h-6 mx-auto text-[#FF8A47]" />
            <div className="text-[24px] sm:text-[30px] font-extrabold tracking-tight">NPPA</div>
            <div className="text-[11px] sm:text-[12px] uppercase tracking-wider text-blue-100 font-medium">
              Fair-Price Bill Auditing
            </div>
          </div>

          <div className="space-y-1">
            <Clock className="w-6 h-6 mx-auto text-[#FF8A47]" />
            <div className="text-[24px] sm:text-[30px] font-extrabold tracking-tight">&lt; 15 min</div>
            <div className="text-[11px] sm:text-[12px] uppercase tracking-wider text-blue-100 font-medium">
              Tele-Specialist Connect
            </div>
          </div>

          <div className="space-y-1">
            <Activity className="w-6 h-6 mx-auto text-[#FF8A47]" />
            <div className="text-[24px] sm:text-[30px] font-extrabold tracking-tight">70–91%</div>
            <div className="text-[11px] sm:text-[12px] uppercase tracking-wider text-blue-100 font-medium">
              Generic Medicine Savings
            </div>
          </div>

          <div className="space-y-1">
            <HeartHandshake className="w-6 h-6 mx-auto text-[#FF8A47]" />
            <div className="text-[24px] sm:text-[30px] font-extrabold tracking-tight">24/7</div>
            <div className="text-[11px] sm:text-[12px] uppercase tracking-wider text-blue-100 font-medium">
              Blood Bank &amp; Ambulance
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
