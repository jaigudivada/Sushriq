import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../ui/Card';

export const HowItWorksSection: React.FC<{ compactContainer?: boolean }> = ({
  compactContainer = false,
}) => {
  const { t } = useTranslation();

  const steps = [
    {
      step: '01',
      title: t('howItWorks.steps.s1Title'),
      description: t('howItWorks.steps.s1Desc'),
    },
    {
      step: '02',
      title: t('howItWorks.steps.s2Title'),
      description: t('howItWorks.steps.s2Desc'),
    },
    {
      step: '03',
      title: t('howItWorks.steps.s3Title'),
      description: t('howItWorks.steps.s3Desc'),
    },
  ];

  return (
    <section className="py-12 border-t border-[#E8ECF3]">
      <div className={compactContainer ? 'space-y-8' : 'max-w-[1120px] mx-auto px-4 sm:px-6 space-y-12'}>
        
        {/* Section Header */}
        <div className="max-w-[640px] space-y-2 text-left">
          <span className="text-[13px] text-[#334155]">{t('howItWorks.eyebrow')}</span>
          <h2 className="section-title text-xl sm:text-[22px] font-semibold text-[#0F172A]">
            {t('howItWorks.heading')}
          </h2>
          <p className="text-[15px] leading-6 text-[#1E293B]">
            {t('howItWorks.subheading')}
          </p>
        </div>

        {/* Three numbered steps in Glass Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 text-left">
          {steps.map((s) => (
            <Card key={s.step} className="p-6 space-y-2.5">
              <span className="text-[12px] font-semibold text-[#FF5C00] block">
                {s.step}
              </span>
              <h3 className="card-title text-[16px] font-semibold text-[#0F172A]">
                {s.title}
              </h3>
              <p className="text-[14px] leading-6 text-[#1E293B]">
                {s.description}
              </p>
            </Card>
          ))}
        </div>

      </div>
    </section>
  );
};
