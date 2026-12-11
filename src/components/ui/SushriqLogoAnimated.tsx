import React, { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';
import { SUSHRIQ_LOGO_DATA } from './sushriqLogoPaths';

export interface SushriqLogoAnimatedProps {
  className?: string;
  onComplete?: () => void;
  autoPlay?: boolean;
}

export const SushriqLogoAnimated: React.FC<SushriqLogoAnimatedProps> = ({
  className = 'w-full h-auto',
  onComplete,
  autoPlay = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const clipRectRef = useRef<SVGRectElement | null>(null);

  const mapFill = (fill: string) =>
    fill.startsWith('url(#') ? `url(#${uid}_${fill.slice(5, -1)})` : fill;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!autoPlay || prefersReducedMotion) {
      if (clipRectRef.current) {
        clipRectRef.current.setAttribute('width', '1420');
      }
      if (prefersReducedMotion && onComplete) {
        const timer = window.setTimeout(onComplete, 300);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    const ctx = gsap.context(() => {
      const sEmblem = svg.querySelector('#s-emblem');
      const sCross = svg.querySelector('#s-cross');
      const sFigure = svg.querySelector('#s-figure');
      const sHeart = svg.querySelector('#s-heart');
      const brandArc = svg.querySelector('#brand-arc');
      const letterIDot = svg.querySelector('#letter-i-dot');
      const letters = svg.querySelectorAll('.sushriq-letter');

      // Initial states
      gsap.set(sEmblem, {
        x: 540,
        scale: 0.86,
        opacity: 0,
        transformOrigin: '50% 50%',
      });
      gsap.set(sCross, { scale: 0.45, opacity: 0, transformOrigin: '345px 572px' });
      gsap.set(sFigure, { y: 20, opacity: 0 });
      gsap.set(sHeart, { scale: 0.35, y: 18, opacity: 0, transformOrigin: '570px 125px' });

      gsap.set(clipRectRef.current, { attr: { width: 0 } });
      gsap.set(letters, { x: -130, opacity: 0 });
      gsap.set(brandArc, { x: -180, opacity: 0 });
      gsap.set(letterIDot, {
        scale: 0.25,
        y: -26,
        opacity: 0,
        transformOrigin: '1458px 432px',
      });

      const tl = gsap.timeline({
        onComplete: () => {
          onComplete?.();
        },
      });

      // Phase 1: The "S" emblem arrives first, centered in frame
      tl.to(sEmblem, {
        scale: 1,
        opacity: 1,
        duration: 0.5,
        ease: 'power3.out',
      })
        .to(
          sCross,
          { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(1.7)' },
          '-=0.32'
        )
        .to(
          sFigure,
          { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' },
          '-=0.28'
        )
        .to(
          sHeart,
          { scale: 1, y: 0, opacity: 1, duration: 0.38, ease: 'back.out(2)' },
          '-=0.26'
        )
        // Phase 2: S glides left while "ushriq" + arc reveal sideways from behind S
        .to(
          sEmblem,
          { x: 0, duration: 0.72, ease: 'power3.inOut' },
          '+=0.12'
        )
        .to(
          clipRectRef.current,
          { attr: { width: 1420 }, duration: 0.82, ease: 'power3.out' },
          '<0.08'
        )
        .to(
          letters,
          {
            x: 0,
            opacity: 1,
            duration: 0.58,
            stagger: 0.065,
            ease: 'power3.out',
          },
          '<0.04'
        )
        .to(
          brandArc,
          { x: 0, opacity: 1, duration: 0.78, ease: 'power2.out' },
          '<0.06'
        )
        .to(
          letterIDot,
          {
            scale: 1,
            y: 0,
            opacity: 1,
            duration: 0.36,
            ease: 'back.out(2.2)',
          },
          '-=0.35'
        );
    }, svgRef);

    return () => ctx.revert();
  }, [autoPlay, onComplete]);

  const renderPaths = (items: ReadonlyArray<{ fill: string; d: string }>, prefix: string) =>
    items.map((item, idx) => (
      <path key={`${prefix}-${idx}`} fill={mapFill(item.fill)} d={item.d} />
    ));

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1920 819"
      className={className}
      role="img"
      aria-label="Sushriq Logo"
    >
      <defs>
        {SUSHRIQ_LOGO_DATA.gradients.map((g) => (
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

        {/* Sideways reveal mask originating behind the S emblem */}
        <clipPath id={`${uid}_reveal_behind_s`}>
          <rect ref={clipRectRef} x="520" y="0" width="1420" height="819" />
        </clipPath>
      </defs>

      {/* Remaining wordmark + sweeping arc emerging from behind the S */}
      <g id="wordmark-reveal" clipPath={`url(#${uid}_reveal_behind_s)`}>
        <g id="brand-arc">{renderPaths(SUSHRIQ_LOGO_DATA.brandArc, 'arc')}</g>
        <g id="letter-u" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterU, 'u')}
        </g>
        <g id="letter-s" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterS, 's')}
        </g>
        <g id="letter-h" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterH, 'h')}
        </g>
        <g id="letter-r" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterR, 'r')}
        </g>
        <g id="letter-i-stem" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterIStem, 'i-stem')}
        </g>
        <g id="letter-i-dot">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterIDot, 'i-dot')}
        </g>
        <g id="letter-q" className="sushriq-letter">
          {renderPaths(SUSHRIQ_LOGO_DATA.letterQ, 'q')}
        </g>
      </g>

      {/* Primary S Emblem (renders above the reveal boundary so text emerges from behind it) */}
      <g id="s-emblem">
        <g id="s-ribbon-upper">
          {renderPaths(SUSHRIQ_LOGO_DATA.sUpperRibbon, 's-up')}
        </g>
        <g id="s-ribbon-lower">
          {renderPaths(SUSHRIQ_LOGO_DATA.sLowerRibbon, 's-low')}
          {renderPaths(SUSHRIQ_LOGO_DATA.sInnerAccent, 's-acc')}
        </g>
        <g id="s-cross">{renderPaths(SUSHRIQ_LOGO_DATA.sCross, 's-cross')}</g>
        <g id="s-figure">{renderPaths(SUSHRIQ_LOGO_DATA.sFigure, 's-fig')}</g>
        <g id="s-heart">{renderPaths(SUSHRIQ_LOGO_DATA.sHeart, 's-heart')}</g>
      </g>
    </svg>
  );
};
