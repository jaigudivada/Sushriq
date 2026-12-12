import React, { useEffect, useId, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { HOME_HERO_DATA } from './homeHeroPaths';
import { usePreloaderDone } from '../layout/Preloader';

export interface HomeHeroAnimatedProps {
  className?: string;
}

const FEATURE_META = [
  { id: 'feat_top_left', cx: 520, cy: 230, rot: -8, to: '/pricing-transparency', label: 'Procedure pricing' },
  { id: 'feat_top_right', cx: 860, cy: 190, rot: 8, to: '/blood-bank', label: 'Blood bank' },
  { id: 'feat_mid_left', cx: 215, cy: 505, rot: -10, to: '/patient', label: 'Medical history & passport' },
  { id: 'feat_mid_right', cx: 1200, cy: 510, rot: 10, to: '/ambulance-services', label: 'Ambulance services' },
  { id: 'feat_bottom_left', cx: 240, cy: 815, rot: -8, to: '/live-consulting', label: 'Live Consulting' },
  { id: 'feat_bottom_right', cx: 1200, cy: 850, rot: 8, to: '/pharmacy-comparison', label: 'Medicine prices' },
  { id: 'feat_bottom_badge', cx: 930, cy: 985, rot: 6, to: null, label: null },
] as const;

const BOT_CENTER_X = 690;
const BOT_CENTER_Y = 620;

export const HomeHeroAnimated: React.FC<HomeHeroAnimatedProps> = ({
  className = 'w-full h-auto',
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const preloaderDone = usePreloaderDone();
  const navigate = useNavigate();

  const mapFill = (fill: string) =>
    fill.startsWith('url(#') ? `url(#${uid}_${fill.slice(5, -1)})` : fill;

  const featureGroups = useMemo(
    () =>
      FEATURE_META.map((meta) => ({
        ...meta,
        paths: HOME_HERO_DATA[meta.id],
      })),
    []
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const bot = svg.querySelector('#hero-bot-core');

      gsap.set(bot, {
        scale: 0.92,
        y: 12,
        opacity: 1,
        transformOrigin: `${BOT_CENTER_X}px ${BOT_CENTER_Y}px`,
      });

      FEATURE_META.forEach((f) => {
        const el = svg.querySelector(`#${f.id}`);
        if (!el) return;
        gsap.set(el, {
          x: (BOT_CENTER_X - f.cx) * 0.45,
          y: (BOT_CENTER_Y - f.cy) * 0.45,
          scale: 0.65,
          rotation: f.rot * 0.5,
          opacity: 0,
          transformOrigin: `${f.cx}px ${f.cy}px`,
        });
      });

      if (!preloaderDone) return;

      const tl = gsap.timeline();

      // 1. Bot snaps into place immediately
      tl.to(bot, {
        scale: 1,
        y: 0,
        opacity: 1,
        duration: 0.28,
        ease: 'power3.out',
        force3D: true,
      });

      // 2. Surrounding healthcare feature blocks emerge briskly from behind the bot
      FEATURE_META.forEach((f, idx) => {
        const el = svg.querySelector(`#${f.id}`);
        if (!el) return;
        tl.to(
          el,
          {
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.28,
            ease: 'back.out(1.2)',
            force3D: true,
          },
          0.06 + idx * 0.025
        );
      });
    }, svgRef);

    return () => ctx.revert();
  }, [preloaderDone]);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1383 1137"
      className={className}
      role="img"
      aria-label="Sushriq healthcare assistant and interactive feature links"
    >
      <defs>
        {HOME_HERO_DATA.gradients.map((g) => (
          <linearGradient
            key={g.id}
            id={`${uid}_${g.id}`}
            gradientUnits="userSpaceOnUse"
            x1={g.x1}
            y1={g.y1}
            x2={g.x2}
            y2={g.y2}
          >
            {g.stops.map((s, idx) => (
              <stop key={idx} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        ))}
      </defs>

      {/* Layer 1: Clickable feature hyperlinks emerging from behind the bot */}
      <g id="hero-features-layer">
        {featureGroups.map((group) => {
          const isLink = Boolean(group.to);
          return (
            <g
              key={group.id}
              id={group.id}
              role={isLink ? 'link' : undefined}
              tabIndex={isLink ? 0 : undefined}
              aria-label={group.label || undefined}
              onClick={
                group.to
                  ? () => {
                      navigate(group.to!);
                    }
                  : undefined
              }
              onKeyDown={
                group.to
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(group.to!);
                      }
                    }
                  : undefined
              }
              style={isLink ? { cursor: 'pointer' } : undefined}
              className={isLink ? 'transition-transform duration-200 hover:scale-[1.04] focus:outline-none' : undefined}
            >
              {group.label && <title>{group.label}</title>}
              {group.paths.map((p, idx) => (
                <path key={`${group.id}-${idx}`} fill={mapFill(p.fill)} d={p.d} />
              ))}
            </g>
          );
        })}
      </g>

      {/* Layer 2: Central Sushriq Bot */}
      <g id="hero-bot-core">
        {HOME_HERO_DATA.bot.map((p, idx) => (
          <path key={`bot-${idx}`} fill={mapFill(p.fill)} d={p.d} />
        ))}
      </g>
    </svg>
  );
};
