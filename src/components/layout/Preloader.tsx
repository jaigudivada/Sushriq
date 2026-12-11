import React, { useCallback, useRef, useState } from 'react';
import gsap from 'gsap';
import { SushriqLogoAnimated } from '../ui/SushriqLogoAnimated';

export const Preloader: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const handleAnimationComplete = useCallback(() => {
    const el = overlayRef.current;
    if (!el) {
      setVisible(false);
      return;
    }
    gsap.to(el, {
      opacity: 0,
      y: -10,
      duration: 0.42,
      delay: 0.2,
      ease: 'power2.inOut',
      onComplete: () => setVisible(false),
    });
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white/95 backdrop-blur-md px-6 pointer-events-auto"
    >
      <div className="w-[260px] sm:w-[360px] md:w-[420px]">
        <SushriqLogoAnimated onComplete={handleAnimationComplete} />
      </div>
    </div>
  );
};
