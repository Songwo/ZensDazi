"use client";

import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function PageShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion() ?? false;
  const controls = useAnimationControls();

  useEffect(() => {
    if (reduceMotion) {
      void controls.set({
        opacity: 1,
        y: 0,
        filter: "blur(0px)"
      });
      return;
    }

    controls.set({
      opacity: 0.01,
      y: 12,
      filter: "blur(8px)"
    });

    const frame = window.requestAnimationFrame(() => {
      void controls.start({
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: {
          duration: 0.38,
          ease: [0.22, 1, 0.36, 1]
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [controls, pathname, reduceMotion]);

  return (
    <motion.div
      initial={false}
      animate={controls}
      className="min-h-[100dvh]"
    >
      {children}
    </motion.div>
  );
}
