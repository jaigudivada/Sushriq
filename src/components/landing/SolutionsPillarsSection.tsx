import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const SolutionsPillarsSection: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const role = isAuthenticated && user ? user.role : null;

  const isPillarAllowed = (id: string) => {
    if (role === 'patient') return true;
    if (role === 'doctor') return id === 'emergency-passport';
    if (role === 'receptionist' || role === 'hospital_admin' || role === 'main_admin' || role === 'admin') {
      return false;
    }
    // Anonymous visitor: public tools only (no emergency passport before login)
    return id !== 'emergency-passport';
  };

  const pillars = [
    {
      id: 'procedure-pricing',
      title: 'Procedure price transparency',
      description:
        'Standardized itemized cost benchmarks across corporate, trust, and government hospital tiers. Download upfront estimate certificates and audit line items to prevent predatory consumable markups.',
      linkTo: '/pricing-transparency',
      ctaText: 'Open procedure pricing',
    },
    {
      id: 'tele-specialists',
      title: 'Tier-2 and tier-3 super-specialists',
      description:
        'Direct tele-consultations connecting regional patients with metro specialists from premier medical networks. Reduces multi-week wait times to same-day digital triage with e-prescriptions.',
      linkTo: '/tele-specialists',
      ctaText: 'Open tele-specialists',
    },
    {
      id: 'emergency-passport',
      title: 'Universal emergency health passport',
      description:
        'Consolidated clinical summary accessible in seconds by OP number, ABHA ID, or phone. Surfaces critical drug allergies and active regimens across hospital silos.',
      linkTo: '/emergency-passport',
      ctaText: 'Open emergency passport',
    },
    {
      id: 'pharmacy-comparison',
      title: 'Prescription medicine prices',
      description:
        'Real-time side-by-side pricing across pharmacy chains and government Jan Aushadhi outlets, paired with bioequivalent generic alternatives that lower annual prescription expenses.',
      linkTo: '/pharmacy-comparison',
      ctaText: 'Open medicine prices',
    },
  ];

  return (
    <section id="solutions" className="py-16 border-t border-[#E8ECF3]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 space-y-12">
        
        {/* Section Header */}
        <div className="max-w-[640px] space-y-2 text-left">
          <span className="text-[13px] text-[#94A3B8]">Healthcare solutions</span>
          <h2 className="section-title text-xl sm:text-[22px] font-semibold text-[#0F172A]">
            Solving critical healthcare challenges
          </h2>
          <p className="text-[15px] leading-6 text-[#475569]">
            A web-native resolution for procedure billing opacity, regional specialist deficits, emergency record amnesia, and prescription disparities.
          </p>
        </div>

        {/* 2-Column Clean Row Grid with Thin Dividers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 border-t border-[#E8ECF3] pt-10">
          {pillars.map((pillar) => (
            <div key={pillar.id} className="space-y-3 text-left">
              <h3 className="card-title text-[17px] font-semibold text-[#0F172A]">
                {pillar.title}
              </h3>
              <p className="text-[15px] leading-6 text-[#475569]">
                {pillar.description}
              </p>
              {isPillarAllowed(pillar.id) && (
                <div>
                  <Link
                    to={pillar.linkTo}
                    className="inline-flex items-center text-[14px] font-medium text-[#2563EB] hover:text-[#1D4ED8] no-underline"
                  >
                    {pillar.ctaText} &rarr;
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
