"use client";

import React from "react";
import { motion } from "framer-motion";
import { REQUIRED_ELAPSED_MINUTES } from "@/components/providers/attendance-provider";

export function AttendanceProgressRing({
  elapsedSeconds,
  isActive,
  isCompleted,
  isIncomplete,
}: {
  elapsedSeconds: number;
  isActive: boolean;
  isCompleted: boolean;
  isIncomplete: boolean;
}) {
  const targetSeconds = REQUIRED_ELAPSED_MINUTES * 60;
  const progress = Math.min(1, elapsedSeconds / targetSeconds);

  const size = 196;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const hrs = Math.floor(elapsedSeconds / 3600);
  const mins = Math.floor((elapsedSeconds % 3600) / 60);
  const secs = elapsedSeconds % 60;
  const timerText = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;

  const strokeColor = isCompleted
    ? "#136C3E"
    : isIncomplete
      ? "#D97706"
      : isActive
        ? "#C81E24"
        : "var(--border)";

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-1.5">
          {isActive && (
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C81E24] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C81E24]" />
            </span>
          )}
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
            {isCompleted
              ? "Target Met"
              : isIncomplete
                ? "Incomplete"
                : isActive
                  ? "Live Shift"
                  : "Ready"}
          </span>
        </div>

        <span className="mt-1 font-mono text-[28px] font-bold tracking-tight text-[#E9DED6] tabular-nums">
          {timerText}
        </span>

        <span className="mt-0.5 text-[11px] font-medium text-[#A88B78]">
          Target: 09:00:00
        </span>
      </div>
    </div>
  );
}
