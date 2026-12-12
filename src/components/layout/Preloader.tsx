import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import gsap from 'gsap';
import { SushriqLogoAnimated } from '../ui/SushriqLogoAnimated';

const PreloaderContext = createContext<boolean>(true);

export const usePreloaderDone = () => useContext(PreloaderContext);

export const PreloaderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(true);
  const [done, setDone] = useState(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const handleAnimationComplete = useCallback(() => {
    const el = overlayRef.current;
    if (!el) {
      setDone(true);
      setVisible(false);
      return;
    }
    gsap.to(el, {
      opacity: 0,
      y: -10,
      duration: 0.55,
      delay: 0.35,
      ease: 'power2.inOut',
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
