import { motion } from 'framer-motion';

export function AnimatedBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060913]">
      <div className="arcade-grid absolute inset-0 opacity-70" />

      <motion.div
        animate={{
          x: [0, 40, -20, 0],
          y: [0, -30, 30, 0],
          scale: [1, 1.12, 0.96, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-40 -left-32 h-[480px] w-[480px] rounded-full bg-purple-600/20 blur-[130px]"
      />

      <motion.div
        animate={{
          x: [0, -50, 25, 0],
          y: [0, 40, -25, 0],
          scale: [1, 0.92, 1.1, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/3 -right-32 h-[460px] w-[460px] rounded-full bg-cyan-500/20 blur-[130px]"
      />

      <motion.div
        animate={{
          x: [0, 30, -30, 0],
          y: [0, -20, 20, 0],
        }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-40 left-1/3 h-[400px] w-[400px] rounded-full bg-indigo-600/15 blur-[130px]"
      />
    </div>
  );
}
