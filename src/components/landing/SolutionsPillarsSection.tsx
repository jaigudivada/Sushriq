import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../ui/Card';

export const SolutionsPillarsSection: React.FC<{ compactContainer?: boolean }> = ({
  compactContainer = false,
}) => {
  const { t } = useTranslation();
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
      title: t('solutions.cards.pricing.title'),
      description: t('solutions.cards.pricing.description'),
      linkTo: '/pricing-transparency',
      ctaText: t('solutions.cards.pricing.cta'),
    },
    {
      id: 'tele-specialists',
      title: t('solutions.cards.tele.title'),
      description: t('solutions.cards.tele.description'),
      linkTo: '/live-consulting',
      ctaText: t('solutions.cards.tele.cta'),
    },
    {
      id: 'pharmacy-comparison',
      title: t('solutions.cards.pharma.title'),
      description: t('solutions.cards.pharma.description'),
      linkTo: '/pharmacy-comparison',
      ctaText: t('solutions.cards.pharma.cta'),
    },
    {
      id: 'blood-bank',
      title: t('solutions.cards.blood.title'),
      description: t('solutions.cards.blood.description'),
      linkTo: '/blood-bank',
      ctaText: t('solutions.cards.blood.cta'),
    },
  ];

  return (
    <section id="solutions" className="py-12 border-t border-[#E8ECF3]">
      <div className={compactContainer ? 'space-y-8' : 'max-w-[1120px] mx-auto px-4 sm:px-6 space-y-12'}>
        
        {/* Section Header */}
        <div className="max-w-[640px] space-y-2 text-left">
          <span className="text-[13px] text-[#334155]">{t('solutions.eyebrow')}</span>
          <h2 className="section-title text-xl sm:text-[22px] font-semibold text-[#0F172A]">
            {t('solutions.heading')}
          </h2>
          <p className="text-[16px] leading-6 text-[#334155]">
            {t('solutions.subheading')}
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
                <p className="text-[15px] leading-6 text-[#334155]">
                  {pillar.description}
                </p>
              </div>
              {isPillarAllowed(pillar.id) && (
                <div className="pt-1">
                  <Link
                    to={pillar.linkTo}
                    className="inline-flex items-center text-[14px] font-semibold text-[#FF5C00] hover:text-[#E04F00] no-underline"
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
