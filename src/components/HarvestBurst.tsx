import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';

interface BurstEvent {
  id: number;
  message?: string;
}

interface CelebrationContextValue {
  celebrate: (message?: string) => void;
}

const CelebrationContext = createContext<CelebrationContextValue>({
  celebrate: () => {},
});

export function useCelebration() {
  return useContext(CelebrationContext);
}

const PARTICLE_SPECS = [
  { x: -120, y: -110, rotate: -25, color: '#059669', shape: 'leaf' },
  { x: -70, y: -145, rotate: 18, color: '#f59e0b', shape: 'sun' },
  { x: -20, y: -160, rotate: -12, color: '#ea580c', shape: 'seed' },
  { x: 35, y: -150, rotate: 24, color: '#10b981', shape: 'leaf' },
  { x: 90, y: -135, rotate: -30, color: '#fbbf24', shape: 'sun' },
  { x: 135, y: -95, rotate: 15, color: '#0d9488', shape: 'seed' },
  { x: -100, y: -70, rotate: 40, color: '#fbbf24', shape: 'seed' },
  { x: 105, y: -65, rotate: -22, color: '#059669', shape: 'leaf' },
] as const;

export function CelebrationProvider({ children }: { children: React.ReactNode }) {
  const [activeBurst, setActiveBurst] = useState<BurstEvent | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const celebrate = useCallback((message?: string) => {
    const id = Date.now();
    setActiveBurst({ id, message });
    setTimeout(() => {
      setActiveBurst((curr) => (curr && curr.id === id ? null : curr));
    }, 2400);
  }, []);

  return (
    <CelebrationContext.Provider value={{ celebrate }}>
      {children}

      <div className="fixed inset-x-0 bottom-6 z-50 pointer-events-none flex flex-col items-center justify-end px-4">
        <AnimatePresence>
          {activeBurst && (
            <div key={activeBurst.id} className="relative flex flex-col items-center">
              {!prefersReducedMotion && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none">
                  {PARTICLE_SPECS.map((p, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
                      animate={{
                        opacity: [0, 1, 1, 0],
                        x: p.x,
                        y: p.y,
                        scale: [0.5, 1.15, 0.9],
                        rotate: p.rotate * 2,
                      }}
                      transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute"
                    >
                      {p.shape === 'leaf' && (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill={p.color}>
                          <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75" />
                        </svg>
                      )}
                      {p.shape === 'sun' && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill={p.color}>
                          <circle cx="12" cy="12" r="5" />
                          <path
                            d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"
                            stroke={p.color}
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                      {p.shape === 'seed' && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill={p.color}>
                          <path d="M12 2C7.5 7 6 11.5 6 15a6 6 0 0 0 12 0c0-3.5-1.5-8-6-13z" />
                        </svg>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}

              {activeBurst.message && (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-emerald-700 text-white border-2 border-emerald-400/50 text-xs font-semibold shadow-[0_4px_0_0_rgba(5,150,105,0.35)]"
                >
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{activeBurst.message}</span>
                </motion.div>
              )}
            </div>
          )}
        </AnimatePresence>
      </div>
    </CelebrationContext.Provider>
  );
}
