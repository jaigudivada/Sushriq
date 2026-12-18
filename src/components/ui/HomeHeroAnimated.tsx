import React, { useEffect, useId, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { HOME_HERO_DATA } from './homeHeroPaths';
import { usePreloaderDone } from '../layout/Preloader';

export interface HomeHeroAnimatedProps {
  className?: string;
}

const CENTER_X = 1532;
const CENTER_Y = 992;

// Exact clockwise 6-slot clock-face positions from public/Homepage image svg.svg
const FEATURE_CLOCK_RING = [
  {
    id: 'feat_appointments',
    key: 'appointments',
    cx: 1536,
    cy: 372,
    clipR: 213,
    to: '/live-consulting',
    label: 'Appointments — Live Consulting',
  },
  {
    id: 'feat_blood_bank',
    key: 'bloodBank',
    cx: 2162,
    cy: 681,
    clipR: 199,
    to: '/blood-bank',
    label: 'Blood Bank',
  },
  {
    id: 'feat_medicine_prices',
    key: 'medicinePrices',
    cx: 2156,
    cy: 1326,
    clipR: null,
    to: '/pharmacy-comparison',
    label: 'Medicine Prices',
  },
  {
    id: 'feat_ambulance',
    key: 'ambulance',
    cx: 1532,
    cy: 1644,
    clipR: null,
    to: '/ambulance-services',
    label: 'Ambulance Services',
  },
  {
    id: 'feat_procedure_prices',
    key: 'procedurePrices',
    cx: 912,
    cy: 1322,
    clipR: null,
    to: '/pricing-transparency',
    label: 'Procedure Prices',
  },
  {
    id: 'feat_medical_history',
    key: 'medicalHistory',
    cx: 910,
    cy: 679,
    clipR: null,
    to: '/patient',
    label: 'Medical History & Passport',
  },
] as const;

export const HomeHeroAnimated: React.FC<HomeHeroAnimatedProps> = ({
  className = 'w-full h-auto',
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pausedRef = useRef(false);
  const preloaderDone = usePreloaderDone();
  const navigate = useNavigate();

  const mapFill = (fill: string) =>
    fill.startsWith('url(#') ? `url(#${uid}_${fill.slice(5, -1)})` : fill;

  const featureGroups = useMemo(
    () =>
      FEATURE_CLOCK_RING.map((meta) => ({
        ...meta,
        paths: HOME_HERO_DATA[meta.key],
      })),
    []
  );

  // Outer arc stubs from appointments[0] and bloodBank[0] clipped to stay on the stationary orbit ring
  const orbitStubs = useMemo(
    () => [
      { path: HOME_HERO_DATA.appointments[0], maskId: `${uid}_stub_mask_appt` },
      { path: HOME_HERO_DATA.bloodBank[0], maskId: `${uid}_stub_mask_blood` },
    ],
    [uid]
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let intervalId: number | null = null;

    const ctx = gsap.context(() => {
      const logo = svg.querySelector('#hero-center-logo');
      const logoHeart = svg.querySelector('#hero-logo-heart');
      const orbitRing = svg.querySelector('#hero-orbit-ring');
      const orbitDots = svg.querySelectorAll('.hero-orbit-dot');
      const featureEls = FEATURE_CLOCK_RING.map((f) => svg.querySelector(`#${f.id}`));

      if (prefersReducedMotion) {
        gsap.set([logo, orbitRing, ...featureEls], {
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          opacity: 1,
        });
        return;
      }

      // Initial pre-assembly state
      gsap.set(logo, {
        scale: 0.82,
        opacity: 0,
        transformOrigin: `${CENTER_X}px ${CENTER_Y}px`,
      });
      gsap.set(orbitRing, {
        scale: 0.92,
        opacity: 0,
        transformOrigin: `${CENTER_X}px ${CENTER_Y}px`,
      });
      FEATURE_CLOCK_RING.forEach((f, idx) => {
        const el = featureEls[idx];
        if (!el) return;
        gsap.set(el, {
          x: (CENTER_X - f.cx) * 0.28,
          y: (CENTER_Y - f.cy) * 0.28,
          scale: 0.72,
          opacity: 0,
          transformOrigin: `${f.cx}px ${f.cy}px`,
        });
      });

      if (!preloaderDone) return;

      // Coordinated GSAP reconstruction timeline
      const tl = gsap.timeline({
        onComplete: () => {
          // Subtle living pulse on the center heart
          if (logoHeart) {
            gsap.to(logoHeart, {
              scale: 1.07,
              duration: 1.1,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
              transformOrigin: '1660px 792px',
            });
          }

          // Clock-seconds-hand discrete revolution around the center logo
          let step = 0;
          const total = FEATURE_CLOCK_RING.length;

          const tickClock = () => {
            if (pausedRef.current) return;
            step = (step + 1) % total;

            FEATURE_CLOCK_RING.forEach((feature, homeIdx) => {
              const el = featureEls[homeIdx];
              if (!el) return;

              const targetSlot = FEATURE_CLOCK_RING[(homeIdx + step) % total];
              gsap.to(el, {
                x: targetSlot.cx - feature.cx,
                y: targetSlot.cy - feature.cy,
                duration: 0.36,
                ease: 'back.out(1.35)',
                overwrite: 'auto',
                force3D: true,
              });
            });

            // Subtle synchronized tick pulse on the 6 connector dots
            if (orbitDots.length > 0) {
              gsap.fromTo(
                orbitDots,
                { scale: 1 },
                {
                  scale: 1.16,
                  duration: 0.16,
                  yoyo: true,
                  repeat: 1,
                  ease: 'power2.out',
                  transformOrigin: 'center center',
                }
              );
            }
          };

          intervalId = window.setInterval(tickClock, 1250);
        },
      });

      tl.to(logo, {
        scale: 1,
        opacity: 1,
        duration: 0.45,
        ease: 'power3.out',
        force3D: true,
      })
        .to(
          orbitRing,
          {
            scale: 1,
            opacity: 1,
            duration: 0.4,
            ease: 'power2.out',
            force3D: true,
          },
          '-=0.2'
        )
        .to(
          featureEls.filter(Boolean),
          {
            x: 0,
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.42,
            stagger: 0.06,
            ease: 'back.out(1.3)',
            force3D: true,
          },
          '-=0.25'
        );
    }, svgRef);

    return () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      ctx.revert();
    };
  }, [preloaderDone]);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={HOME_HERO_DATA.viewBox}
      className={className}
      role="img"
      aria-label="Sushriq healthcare ecosystem: Appointments, Blood Bank, Medicine Prices, Ambulance, Procedure Prices, and Medical History"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <defs>
        {HOME_HERO_DATA.gradients.map((g) => (
          <linearGradient
            key={g.id}
            id={`${uid}_${g.id}`}
            gradientUnits={g.gradientUnits || 'userSpaceOnUse'}
            x1={g.x1}
            y1={g.y1}
            x2={g.x2}
            y2={g.y2}
            gradientTransform={'gradientTransform' in g ? g.gradientTransform : undefined}
          >
            {g.stops.map((s, idx) => (
              <stop
                key={idx}
                offset={s.offset}
                stopColor={s.color}
                stopOpacity={'opacity' in s ? s.opacity : undefined}
              />
            ))}
          </linearGradient>
        ))}

        {/* Clean circular clipPaths for medallions whose outer stroke merged with orbit arcs */}
        <clipPath id={`${uid}_clip_feat_appointments`}>
          <circle cx="1536" cy="372" r="213" />
        </clipPath>
        <clipPath id={`${uid}_clip_feat_blood_bank`}>
          <circle cx="2162" cy="681" r="199" />
        </clipPath>

        {/* Inverse masks so the stationary orbit ring retains the exact outer arc stubs */}
        <mask id={`${uid}_stub_mask_appt`}>
          <rect x="0" y="0" width="3072" height="2048" fill="white" />
          <circle cx="1536" cy="372" r="212" fill="black" />
        </mask>
        <mask id={`${uid}_stub_mask_blood`}>
          <rect x="0" y="0" width="3072" height="2048" fill="white" />
          <circle cx="2162" cy="681" r="198" fill="black" />
        </mask>
      </defs>

      {/* Layer 1: Stationary Orbit Ring & 6 Connector Dots */}
      <g id="hero-orbit-ring">
        {HOME_HERO_DATA.orbitArcs.map((p, idx) => (
          <path key={`arc-${idx}`} fill={mapFill(p.fill)} d={p.d} />
        ))}
        {orbitStubs.map((stub, idx) => (
          <g key={`stub-${idx}`} mask={`url(#${stub.maskId})`}>
            <path fill={mapFill(stub.path.fill)} d={stub.path.d} />
          </g>
        ))}
        {Array.from({ length: 6 }).map((_, pairIdx) => {
          const outer = HOME_HERO_DATA.orbitDots[pairIdx * 2];
          const inner = HOME_HERO_DATA.orbitDots[pairIdx * 2 + 1];
          return (
            <g key={`dot-${pairIdx}`} className="hero-orbit-dot">
              <path fill={mapFill(outer.fill)} d={outer.d} />
              <path fill={mapFill(inner.fill)} d={inner.d} />
            </g>
          );
        })}
      </g>

      {/* Layer 2: 6 Interactive Feature Medallions revolving like seconds on a clock */}
      <g id="hero-features-layer">
        {featureGroups.map((group) => (
          <g
            key={group.id}
            id={group.id}
            role="link"
            tabIndex={0}
            aria-label={group.label}
            clipPath={group.clipR ? `url(#${uid}_clip_${group.id})` : undefined}
            onClick={() => navigate(group.to)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate(group.to);
              }
            }}
            style={{ cursor: 'pointer' }}
            className="focus:outline-none"
          >
            <title>{group.label}</title>
            {group.paths.map((p, idx) => (
              <path key={`${group.id}-${idx}`} fill={mapFill(p.fill)} d={p.d} />
            ))}
          </g>
        ))}
      </g>

      {/* Layer 3: Central Sushriq "S" Emblem */}
      <g id="hero-center-logo">
        <g id="hero-logo-ribbon">
          {HOME_HERO_DATA.centerLogo.slice(0, 8).map((p, idx) => (
            <path key={`logo-r-${idx}`} fill={mapFill(p.fill)} d={p.d} />
          ))}
        </g>
        <g id="hero-logo-heart">
          <path
            fill={mapFill(HOME_HERO_DATA.centerLogo[8].fill)}
            d={HOME_HERO_DATA.centerLogo[8].d}
          />
        </g>
        <g id="hero-logo-person-cross">
          {HOME_HERO_DATA.centerLogo.slice(9).map((p, idx) => (
            <path key={`logo-pc-${idx}`} fill={mapFill(p.fill)} d={p.d} />
          ))}
        </g>
      </g>
    </svg>
  );
};
