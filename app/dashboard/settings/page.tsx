"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Palette,
  RotateCcw,
  Save,
  ShieldAlert,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { Card, CardHeader } from "@/components/ui/primitives";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

export default function SettingsPage() {
  const { user } = useAuth();
  const { settings, updateSettings, resetSettings } = useSettings();
  const [savedBanner, setSavedBanner] = useState(false);

  if (user?.role !== "owner_admin") {
    return (
      <AppShell title="Attendance Settings" breadcrumb="Access Restricted">
        <Card className="p-8 text-center max-w-md mx-auto mt-6">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#9B4546]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[var(--foreground)]">
            Admin Access Required
          </h2>
          <p className="mt-1 text-[13px] text-[var(--bronze)]">
            Working hours and attendance rules can only be configured by an
            Admin.
          </p>
        </Card>
      </AppShell>
    );
  }

  const actor = user.name;
  const triggerSaved = () => {
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2000);
  };

  return (
    <AppShell title="Attendance Settings" breadcrumb="Settings">
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--foreground)]">
              Working Hours &amp; Attendance Rules
            </h2>
            <p className="text-[13px] text-[var(--bronze)]">
              Timezone: Asia/Kolkata · Last updated {settings.lastUpdatedAt}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetSettings(actor);
                triggerSaved();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={triggerSaved}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#641E26] px-4 py-2 text-[13px] font-semibold text-[#F8F5F2] ring-1 ring-[#9B4546]/50 hover:bg-[#81343A]"
            >
              <Save className="h-3.5 w-3.5" />
              Save Rules
            </button>
          </div>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-[13px] text-[var(--status-success-fg)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Attendance rules saved.
          </div>
        )}

        {/* Working Hours & Attendance Policies */}
        <Card variant="oxblood" className="overflow-hidden">
          <CardHeader
            title="Working Hours & Attendance Policy"
            subtitle="Shift duration, 09:30 late threshold, weekly off & event-only GPS"
            action={<Clock className="h-4 w-4 text-[#9B4546]" />}
          />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--foreground)]/80 mb-1">
                  Shift Start
                </label>
                <input
                  type="time"
                  value={settings.shiftStartTime}
                  onChange={(e) =>
                    updateSettings({ shiftStartTime: e.target.value }, actor)
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--foreground)]/80 mb-1">
                  Late After (09:30 not late)
                </label>
                <input
                  type="time"
                  value={settings.lateThresholdTime}
                  onChange={(e) =>
                    updateSettings({ lateThresholdTime: e.target.value }, actor)
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--foreground)]/80 mb-1">
                  Minimum Shift (Minutes)
                </label>
                <input
                  type="number"
                  min={60}
                  max={720}
                  value={settings.minimumShiftMinutes}
                  onChange={(e) =>
                    updateSettings(
                      { minimumShiftMinutes: Number(e.target.value) || 540 },
                      actor
                    )
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--foreground)]/80 mb-1">
                  Weekly Off
                </label>
                <select
                  value={settings.weeklyOffDay}
                  onChange={(e) =>
                    updateSettings(
                      {
                        weeklyOffDay: e.target.value as
                          | "Sunday"
                          | "Saturday & Sunday",
                      },
                      actor
                    )
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                >
                  <option value="Sunday">Sunday</option>
                  <option value="Saturday & Sunday">Saturday &amp; Sunday</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-[13px]">
              <label className="inline-flex items-center gap-2 text-[var(--foreground)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeBreaksInShift}
                  onChange={(e) =>
                    updateSettings(
                      { includeBreaksInShift: e.target.checked },
                      actor
                    )
                  }
                  className="h-4 w-4 accent-[#641E26]"
                />
                Include breaks in 540-minute elapsed duration
              </label>
              <label className="inline-flex items-center gap-2 text-[var(--foreground)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.allowRemoteCheckIn}
                  onChange={(e) =>
                    updateSettings(
                      { allowRemoteCheckIn: e.target.checked },
                      actor
                    )
                  }
                  className="h-4 w-4 accent-[#641E26]"
                />
                Allow remote check-in
              </label>
              <label className="inline-flex items-center gap-2 text-[var(--foreground)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.captureGpsOnEvents}
                  onChange={(e) =>
                    updateSettings(
                      { captureGpsOnEvents: e.target.checked },
                      actor
                    )
                  }
                  className="h-4 w-4 accent-[#641E26]"
                />
                Event-only GPS (no continuous tracking)
              </label>
            </div>
          </div>
        </Card>

        {/* Appearance & Password */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--foreground)]">
                  Theme Preference
                </h3>
                <p className="text-[12px] text-[var(--bronze)]">
                  System follows OS light/dark preference automatically.
                </p>
              </div>
              <Palette className="h-4 w-4 text-[#9B4546] shrink-0" />
            </div>
            <ThemeSwitcher />
          </Card>

          <Card className="p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--foreground)]">
                  Account Password
                </h3>
                <p className="text-[12px] text-[var(--bronze)]">
                  Update your own login password securely.
                </p>
              </div>
              <KeyRound className="h-4 w-4 text-[#9B4546] shrink-0" />
            </div>
            <Link
              href="/dashboard/profile"
              className="inline-flex min-h-[40px] w-fit items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
            >
              Go to Change Password →
            </Link>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
