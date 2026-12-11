import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../ui/Card';

export const SolutionsPillarsSection: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const role = isAuthenticated && user ? user.role : null;

  const isPillarAllowed = (id: string) => {
    if (role === 'main_admin' || role === 'admin') return false;
    if (id === 'blood-bank' || id === 'ambulance-services') return true;
    if (role === 'patient' || !role) return true;
    return false;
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
      id: 'pharmacy-comparison',
      title: 'Prescription medicine prices',
      description:
        'Real-time side-by-side pricing across pharmacy chains and government Jan Aushadhi outlets, paired with bioequivalent generic alternatives that lower annual prescription expenses.',
      linkTo: '/pharmacy-comparison',
      ctaText: 'Open medicine prices',
    },
    {
      id: 'blood-bank',
      title: 'Blood bank & donor network',
      description:
        'Search verified blood bank inventory by city and blood group, donate blood, or send direct requests to registered Sushriq donors when units are not available.',
      linkTo: '/blood-bank',
      ctaText: 'Open blood bank',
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
            A web-native resolution for procedure billing opacity, regional specialist deficits, fragmented medical records, and prescription disparities.
          </p>
        </div>

        {/* 2-Column Glass Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {pillars.map((pillar) => (
            <Card key={pillar.id} className="p-6 flex flex-col justify-between gap-4 text-left">
              <div className="space-y-2.5">
                <h3 className="card-title text-[17px] font-semibold text-[#0F172A]">
                  {pillar.title}
                </h3>
                <p className="text-[14px] leading-6 text-[#475569]">
                  {pillar.description}
                </p>
              </div>
              {isPillarAllowed(pillar.id) && (
                <div className="pt-1">
                  <Link
                    to={pillar.linkTo}
                    className="inline-flex items-center text-[14px] font-medium text-[#2563EB] hover:text-[#1D4ED8] no-underline"
                  >
                    {pillar.ctaText} &rarr;
                  </Link>
                </div>
              )}
            </Card>
          ))}
        </div>

      </div>
    </section>
  );
};
