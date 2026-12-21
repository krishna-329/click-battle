import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { soundFX } from '../utils/sound';

interface CountdownOverlayProps {
  countdownEndsAt: number;
}

export function CountdownOverlay({ countdownEndsAt }: CountdownOverlayProps) {
  const [label, setLabel] = useState<string>('3');
  const lastSpokenRef = useRef<string>('');

  useEffect(() => {
    const update = () => {
      const remaining = countdownEndsAt - Date.now();
      let next = 'GO!';
      if (remaining > 2000) next = '3';
      else if (remaining > 1000) next = '2';
      else if (remaining > 150) next = '1';

      if (next !== lastSpokenRef.current) {
        lastSpokenRef.current = next;
        soundFX.playCountdownBeep(next === 'GO!');
      }
      setLabel(next);
    };

    update();
    const id = setInterval(update, 50);
    return () => clearInterval(id);
  }, [countdownEndsAt]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060913]/85 backdrop-blur-md">
      <p className="mb-4 text-sm font-bold tracking-[0.35em] text-cyan-300 uppercase">
        Get Ready to Click
      </p>
      <AnimatePresence mode="wait">
        <motion.div
          key={label}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className={`font-mono-num text-8xl font-black tracking-tight sm:text-9xl ${
            label === 'GO!'
              ? 'bg-gradient-to-r from-emerald-400 via-cyan-300 to-purple-400 bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(34,211,238,0.6)]'
              : 'text-white drop-shadow-[0_0_35px_rgba(139,92,246,0.6)]'
          }`}
        >
          {label}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
