import { motion, useScroll, useSpring } from 'motion/react';

export function ScrollProgressRail() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[3px] origin-left bg-gradient-to-r from-[#0D9488] via-[#5EEAD4] to-[#FF6B57] z-[80] pointer-events-none"
    />
  );
}
