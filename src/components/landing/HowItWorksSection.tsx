import React from 'react';

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      step: '01',
      title: 'Identity check-in',
      description: 'Patients verify via phone OTP; hospital staff sign in with registered credentials.',
    },
    {
      step: '02',
      title: 'Records and prescriptions',
      description: 'Consolidated clinical records, lab panels, and active medications in one view.',
    },
    {
      step: '03',
      title: 'Desk and OPD routing',
      description: 'Receptionists manage patient check-in and doctors review queue status in real time.',
    },
  ];

  return (
    <section className="py-16 border-t border-[#E8ECF3]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 space-y-12">
        
        {/* Section Header */}
        <div className="max-w-[640px] space-y-2 text-left">
          <span className="text-[13px] text-[#94A3B8]">Workflow</span>
          <h2 className="section-title text-xl sm:text-[22px] font-semibold text-[#0F172A]">
            How Sushriq operates
          </h2>
          <p className="text-[15px] leading-6 text-[#475569]">
            A three-step verification and clinical data flow connecting patients, hospital desks, and doctors.
          </p>
        </div>

        {/* Three numbered steps in one row, no cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-[#E8ECF3] pt-10 text-left">
          {steps.map((s) => (
            <div key={s.step} className="space-y-2">
              <span className="text-[13px] font-medium text-[#94A3B8] block">
                {s.step}
              </span>
              <h3 className="card-title text-[16px] font-semibold text-[#0F172A]">
                {s.title}
              </h3>
              <p className="text-[14px] leading-6 text-[#475569]">
                {s.description}
              </p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
