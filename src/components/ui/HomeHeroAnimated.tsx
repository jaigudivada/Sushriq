import React, { useEffect, useId, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { HOME_HERO_DATA } from './homeHeroPaths';
import { usePreloaderDone } from '../layout/Preloader';

export interface HomeHeroAnimatedProps {
  className?: string;
}

const FEATURE_META = [
  { id: 'feat_top_left', cx: 520, cy: 230, rot: -8 },
  { id: 'feat_top_right', cx: 860, cy: 190, rot: 8 },
  { id: 'feat_mid_left', cx: 215, cy: 505, rot: -10 },
  { id: 'feat_mid_right', cx: 1200, cy: 510, rot: 10 },
  { id: 'feat_bottom_left', cx: 240, cy: 815, rot: -8 },
  { id: 'feat_bottom_right', cx: 1200, cy: 850, rot: 8 },
  { id: 'feat_bottom_badge', cx: 930, cy: 985, rot: 6 },
] as const;

const BOT_CENTER_X = 690;
const BOT_CENTER_Y = 620;

export const HomeHeroAnimated: React.FC<HomeHeroAnimatedProps> = ({
  className = 'w-full h-auto',
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const preloaderDone = usePreloaderDone();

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

      // Keep bot and features in their pre-entry positions until preloader finishes
      gsap.set(bot, {
        scale: 0.78,
        y: 36,
        opacity: 0,
        transformOrigin: `${BOT_CENTER_X}px ${BOT_CENTER_Y}px`,
      });

      FEATURE_META.forEach((f) => {
        const el = svg.querySelector(`#${f.id}`);
        if (!el) return;
        gsap.set(el, {
          x: (BOT_CENTER_X - f.cx) * 0.8,
          y: (BOT_CENTER_Y - f.cy) * 0.8,
          scale: 0.3,
          rotation: f.rot,
          opacity: 0,
          transformOrigin: `${f.cx}px ${f.cy}px`,
        });
      });

      if (!preloaderDone) return;

      const tl = gsap.timeline({ delay: 0.1 });

      // 1. Bot arrives first
      tl.to(bot, {
        scale: 1,
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: 'back.out(1.35)',
      });

      // 2. Surrounding healthcare features emerge slowly from behind the bot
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
            duration: 0.75,
            ease: 'back.out(1.3)',
          },
          0.45 + idx * 0.1
        );
      });

      // 3. Subtle ambient floating motion once assembled
      tl.add(() => {
        gsap.to(bot, {
          y: -8,
          duration: 2.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        FEATURE_META.forEach((f, idx) => {
          const el = svg.querySelector(`#${f.id}`);
          if (!el) return;
          gsap.to(el, {
            y: idx % 2 === 0 ? -7 : 7,
            duration: 2.6 + (idx % 3) * 0.5,
            delay: idx * 0.18,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        });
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
      aria-label="Sushriq healthcare assistant and connected platform features"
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

      {/* Layer 1: Surrounding healthcare features (behind the bot so they emerge from behind it) */}
      <g id="hero-features-layer">
        {featureGroups.map((group) => (
          <g key={group.id} id={group.id}>
            {group.paths.map((p, idx) => (
              <path key={`${group.id}-${idx}`} fill={mapFill(p.fill)} d={p.d} />
            ))}
          </g>
        ))}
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
