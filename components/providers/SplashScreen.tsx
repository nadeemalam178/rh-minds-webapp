"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const SPLASH_SESSION_KEY = "rhminds_splash_shown_v1";

export function SplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reducedMotion || sessionStorage.getItem(SPLASH_SESSION_KEY)) {
        return;
      }
      queueMicrotask(() => setVisible(true));
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
      } catch {
        // Ignore sessionStorage restrictions
      }
      setVisible(false);
    }, 850);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          aria-hidden="true"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0A0A0C] text-white px-6 pointer-events-none"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.26, ease: "easeOut" }}
            className="flex flex-col items-center text-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="RH MINDS"
              className="h-24 w-24 rounded-3xl shadow-2xl shadow-red-900/30 ring-1 ring-white/10"
            />
            <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-white">
              RH <span className="text-[#EF1D25]">MINDS</span>
            </h1>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.22em] text-neutral-400">
              Smart Attendance
            </p>
            <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                transition={{ duration: 0.75, ease: "easeInOut" }}
                className="h-full w-full rounded-full bg-[#EF1D25]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
