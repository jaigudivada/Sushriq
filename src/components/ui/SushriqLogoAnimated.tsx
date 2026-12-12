import React, { useCallback, useEffect, useId, useRef } from 'react';
import gsap from 'gsap';
import { SUSHRIQ_LOGO_DATA } from './sushriqLogoPaths';

export interface SushriqLogoAnimatedProps {
  className?: string;
  onComplete?: () => void;
  autoPlay?: boolean;
  playOnClick?: boolean;
}

export const SushriqLogoAnimated: React.FC<SushriqLogoAnimatedProps> = ({
  className = 'w-full h-auto',
  onComplete,
  autoPlay = true,
  playOnClick = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const clipRectRef = useRef<SVGRectElement | null>(null);
  const ctxRef = useRef<gsap.Context | null>(null);

  const mapFill = (fill: string) =>
    fill.startsWith('url(#') ? `url(#${uid}_${fill.slice(5, -1)})` : fill;

  const runTimeline = useCallback(
    (compact = false) => {
      const svg = svgRef.current;
      if (!svg) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        if (clipRectRef.current) {
          clipRectRef.current.setAttribute('width', '1420');
        }
        onComplete?.();
        return;
      }

      ctxRef.current?.revert();

      ctxRef.current = gsap.context(() => {
        const sEmblem = svg.querySelector('#s-emblem');
        const sCross = svg.querySelector('#s-cross');
        const sFigure = svg.querySelector('#s-figure');
        const sHeart = svg.querySelector('#s-heart');
        const brandArc = svg.querySelector('#brand-arc');
        const letterIDot = svg.querySelector('#letter-i-dot');
        const letters = svg.querySelectorAll('.sushriq-letter');

        gsap.set(sEmblem, {
          x: compact ? 0 : 540,
          scale: compact ? 0.9 : 0.86,
          rotation: compact ? -6 : 0,
          opacity: compact ? 1 : 0,
          transformOrigin: compact ? '340px 410px' : '50% 50%',
        });
        gsap.set(sCross, { scale: 0.45, opacity: 0, transformOrigin: '345px 572px' });
        gsap.set(sFigure, { y: 18, opacity: 0 });
        gsap.set(sHeart, { scale: 0.35, y: 16, opacity: 0, transformOrigin: '570px 125px' });

        gsap.set(clipRectRef.current, { attr: { width: 0 } });
        gsap.set(letters, { x: -120, opacity: 0 });
        gsap.set(brandArc, { x: -160, opacity: 0 });
        gsap.set(letterIDot, {
          scale: 0.25,
          y: -24,
          opacity: 0,
          transformOrigin: '1458px 432px',
        });

        const speed = compact ? 0.85 : 1.35;
        const tl = gsap.timeline({
          onComplete: () => {
            onComplete?.();
          },
        });

        tl.to(sEmblem, {
          scale: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.45 * speed,
          ease: 'back.out(1.6)',
        })
          .to(
            sCross,
            { scale: 1, opacity: 1, duration: 0.32 * speed, ease: 'back.out(1.8)' },
            '-=0.3'
          )
          .to(
            sFigure,
            { y: 0, opacity: 1, duration: 0.32 * speed, ease: 'power2.out' },
            '-=0.26'
          )
          .to(
            sHeart,
            { scale: 1, y: 0, opacity: 1, duration: 0.34 * speed, ease: 'back.out(2)' },
            '-=0.24'
          )
          .to(
            sEmblem,
            { x: 0, duration: 0.65 * speed, ease: 'power3.inOut' },
            compact ? '-=0.2' : '+=0.1'
          )
          .to(
            clipRectRef.current,
            { attr: { width: 1420 }, duration: 0.75 * speed, ease: 'power3.out' },
            '<0.05'
          )
          .to(
            letters,
            {
              x: 0,
              opacity: 1,
              duration: 0.52 * speed,
              stagger: 0.055 * speed,
              ease: 'power3.out',
            },
            '<0.04'
          )
          .to(
            brandArc,
            { x: 0, opacity: 1, duration: 0.7 * speed, ease: 'power2.out' },
            '<0.05'
          )
          .to(
            letterIDot,
            {
              scale: 1,
              y: 0,
              opacity: 1,
              duration: 0.34 * speed,
              ease: 'back.out(2.2)',
            },
            '-=0.3'
          );
      }, svgRef);
    },
    [onComplete]
  );

  useEffect(() => {
    if (autoPlay) {
      runTimeline(false);
    } else if (clipRectRef.current) {
      clipRectRef.current.setAttribute('width', '1420');
    }

    return () => {
      ctxRef.current?.revert();
    };
  }, [autoPlay, runTimeline]);

  const handleClick = () => {
    if (playOnClick) {
      runTimeline(true);
    }
  };

  const renderPaths = (items: ReadonlyArray<{ fill: string; d: string }>, prefix: string) =>
    items.map((item, idx) => (
      <path key={`${prefix}-${idx}`} fill={mapFill(item.fill)} d={item.d} />
    ));

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1920 819"
      onClick={handleClick}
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
