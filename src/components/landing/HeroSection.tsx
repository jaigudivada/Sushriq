import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Video,
  Pill,
  Ambulance,
  ArrowRight,
  Lock,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { HomeHeroAnimated } from '../ui/HomeHeroAnimated';

interface HeroSectionProps {
  hideDesktopVisual?: boolean;
}

const QUICK_SERVICES = [
  { label: 'Video Consult a Specialist', to: '/live-consulting' },
  { label: 'Check Surgery & Bill Prices', to: '/pricing-transparency' },
  { label: 'Compare Medicine & Jan Aushadhi', to: '/pharmacy-comparison' },
  { label: 'Find Blood Bank / Donor', to: '/blood-bank' },
  { label: 'Request Emergency Ambulance', to: '/ambulance-services' },
];

const QUICK_CITIES = ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi-NCR'];

export const HeroSection: React.FC<HeroSectionProps> = ({ hideDesktopVisual = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedService, setSelectedService] = useState(QUICK_SERVICES[0].to);
  const [selectedCity, setSelectedCity] = useState('Hyderabad');

  const handleQuickGo = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(selectedService);
  };

  return (
    <section className="relative">
      {/* Deep Medical Navy Banner */}
      <div className="bg-gradient-to-br from-[#082B52] via-[#0E467F] to-[#145B9E] text-white pt-6 pb-16 sm:pt-10 sm:pb-24">
        <div className={hideDesktopVisual ? 'space-y-6' : 'max-w-[1260px] mx-auto px-4 sm:px-6'}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* Left Column: Trust Badges + Headline + CTAs */}
            <div className="lg:col-span-4 space-y-5 text-center lg:text-left">
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#0B2A4A] text-[11px] font-semibold shadow-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Verified Hospitals &amp; Doctors
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-[11px] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF8A47]" />
                  NPPA Fair-Price Protected
                </span>
              </div>

              <h1 className="text-[28px] sm:text-[38px] lg:text-[40px] leading-[1.15] font-bold text-white tracking-tight">
                {t('hero.title')}{' '}
                <span className="text-[#FF7A2F]">Made Transparent.</span>
              </h1>

              <p className="text-[14px] sm:text-[15px] leading-relaxed text-blue-100 max-w-[46ch] mx-auto lg:mx-0">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[14px] font-semibold no-underline shadow-md transition-colors"
                >
                  <span>{t('hero.signInCta')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#solutions"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-[14px] font-medium no-underline transition-colors"
                >
                  {t('hero.exploreCta')}
                </a>
              </div>

              <p className="text-[12px] text-blue-200">
                {t('hero.trustLine')}
              </p>
            </div>

            {/* Center Column: Interactive Clock-Revolving Ecosystem SVG */}
            <div className={`${hideDesktopVisual ? 'lg:hidden' : 'lg:col-span-5'} flex items-center justify-center`}>
              <div className="w-full max-w-[330px] sm:max-w-[430px] lg:max-w-[min(460px,54vh)] bg-white/95 rounded-3xl p-3 sm:p-4 shadow-2xl border border-white/40">
                <HomeHeroAnimated className="w-full h-auto block" />
              </div>
            </div>

            {/* Right Column: Instant Quick-Start Action Card */}
            <div className="lg:col-span-3">
              <form
                onSubmit={handleQuickGo}
                className="bg-white text-[#0F172A] rounded-2xl shadow-2xl overflow-hidden border border-white/30 text-left max-w-[400px] mx-auto"
              >
                <div className="bg-[#08223E] text-white px-5 py-3.5 text-center">
                  <div className="text-[15px] font-bold">
                    Quick Access <span className="text-[#FF7A2F]">Sushriq</span>
                  </div>
                  <div className="text-[11px] text-blue-200 mt-0.5">
                    Jump directly to any care engine
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-1">
                      What do you need?
                    </label>
                    <select
                      aria-label="Select healthcare service"
                      value={selectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[13px] font-medium text-[#0F172A] focus:outline-none focus:border-[#0B4F93]"
                    >
                      {QUICK_SERVICES.map((svc) => (
                        <option key={svc.to} value={svc.to}>
                          {svc.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-1">
                      Your City
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {QUICK_CITIES.map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => setSelectedCity(city)}
                          className={`py-1.5 px-2 rounded-lg text-[12px] font-medium border cursor-pointer transition-colors ${
                            selectedCity === city
                              ? 'bg-[#EFF6FF] border-[#0B4F93] text-[#0B4F93] font-semibold'
                              : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#94A3B8]'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full h-11 rounded-xl bg-[#FF5C00] hover:bg-[#E04F00] text-white text-[13px] font-bold cursor-pointer border-0 flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <span>Continue Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] pt-0.5">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Zero hidden fees • Privacy-first health records</span>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping White 4-Pillar Trust Strip */}
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 -mt-9 sm:-mt-10 relative z-10">
        <div className="bg-white rounded-2xl shadow-lg border border-[#E2E8F0] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
          <Link to="/pricing-transparency" className="flex items-center gap-3 no-underline group">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0B4F93] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-bold text-[#0B4F93] group-hover:underline">
                NPPA PRICE-CAPPED BILLING
              </div>
              <div className="text-[12px] text-[#475569]">Audit hospital bills upfront</div>
            </div>
          </Link>

          <Link to="/live-consulting" className="flex items-center gap-3 no-underline group">
            <div className="w-10 h-10 rounded-xl bg-[#FFF4ED] text-[#FF5C00] flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-bold text-[#0B4F93] group-hover:underline">
                SAME-DAY TELE-SPECIALISTS
              </div>
              <div className="text-[12px] text-[#475569]">Encrypted video in &lt;15 min</div>
            </div>
          </Link>

          <Link to="/pharmacy-comparison" className="flex items-center gap-3 no-underline group">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-bold text-[#0B4F93] group-hover:underline">
                70–91% GENERIC SAVINGS
              </div>
              <div className="text-[12px] text-[#475569]">Retail vs Jan Aushadhi prices</div>
            </div>
          </Link>

          <Link to="/ambulance-services" className="flex items-center gap-3 no-underline group">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Ambulance className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[12px] font-bold text-[#0B4F93] group-hover:underline">
                24/7 BLOOD &amp; AMBULANCE
              </div>
              <div className="text-[12px] text-[#475569]">Live city &amp; intercity dispatch</div>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
};
