import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import gsap from 'gsap';
import { SushriqLogoAnimated } from '../ui/SushriqLogoAnimated';

const PreloaderContext = createContext<boolean>(true);

export const usePreloaderDone = () => useContext(PreloaderContext);

export const PreloaderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const alreadyLoaded =
    typeof window !== 'undefined' && sessionStorage.getItem('sushriq_preloaded') === '1';
  const [visible, setVisible] = useState(!alreadyLoaded);
  const [done, setDone] = useState(alreadyLoaded);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const handleAnimationComplete = useCallback(() => {
    try {
      sessionStorage.setItem('sushriq_preloaded', '1');
    } catch {
      // ignore storage errors
    }
    const el = overlayRef.current;
    if (!el) {
      setDone(true);
      setVisible(false);
      return;
    }
    gsap.to(el, {
      opacity: 0,
      y: -6,
      duration: 0.18,
      delay: 0.02,
      ease: 'power2.out',
      onStart: () => {
        // Trigger home hero animation as the preloader curtain lifts
        setDone(true);
      },
      onComplete: () => {
        setDone(true);
        setVisible(false);
      },
    });
  }, []);

  return (
    <PreloaderContext.Provider value={done}>
      {visible && (
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-white/95 backdrop-blur-md px-6 pointer-events-auto"
        >
          <div className="w-[260px] sm:w-[360px] md:w-[420px]">
            <SushriqLogoAnimated onComplete={handleAnimationComplete} />
          </div>
        </div>
      )}
      {children}
    </PreloaderContext.Provider>
  );
};
