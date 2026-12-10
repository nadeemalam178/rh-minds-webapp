"use client";

import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  useTheme,
  type ThemePreference,
} from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

const OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export function ThemeSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme preference"
      className={cn(
        "inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-inset)] p-0.5",
        className
      )}
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            aria-label={`Use ${opt.label} theme`}
            title={`${opt.label} theme`}
            onClick={() => setPreference(opt.value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-full text-[11px] font-semibold transition-colors",
              compact ? "px-2 py-1" : "px-3 py-1.5",
              active
                ? "bg-[#C81E24] text-white"
                : "text-[var(--bronze)] hover:text-[var(--foreground)]"
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
