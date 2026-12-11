"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  User,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import {
  REQUIRED_ELAPSED_MINUTES,
  useAttendance,
} from "@/components/providers/attendance-provider";
import { useLeave } from "@/components/providers/leave-provider";
import {
  Card,
  CardHeader,
  SectionHeading,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  cn,
  formatCurrentDate,
  formatMinutesToHours,
  getGreeting,
} from "@/lib/utils";
import type { WorkMode } from "@/types";

export function EmployeeDashboard() {
  const { user } = useAuth();
  const {
    session,
    elapsedMinutes,
    elapsedSeconds,
    remainingMinutes,
    isCheckoutEligible,
    history,
    checkIn,
    checkOut,
  } = useAttendance();
  const { applications, getBalancesForEmployee } = useLeave();
  const [workMode, setWorkMode] = useState<WorkMode>("Office");
  const [busy, setBusy] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const empBalances = getBalancesForEmployee(user?.id ?? "");
  const clAvail =
    (empBalances.find((b) => b.code === "CL")?.total ?? 0) -
    (empBalances.find((b) => b.code === "CL")?.used ?? 0);
  const slAvail =
    (empBalances.find((b) => b.code === "SL")?.total ?? 0) -
    (empBalances.find((b) => b.code === "SL")?.used ?? 0);
  const elAvail =
    (empBalances.find((b) => b.code === "EL")?.total ?? 0) -
    (empBalances.find((b) => b.code === "EL")?.used ?? 0);

  const myLeaves = applications.filter((a) => a.employeeId === user?.id);

  const progressPct = Math.min(
    100,
    Math.round((elapsedMinutes / REQUIRED_ELAPSED_MINUTES) * 100)
  );

  const hrs = Math.floor(elapsedSeconds / 3600);
  const mins = Math.floor((elapsedSeconds % 3600) / 60);
  const secs = elapsedSeconds % 60;
  const liveClock = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;

  const handleCheckIn = async () => {
    setBusy(true);
    setCheckInError(null);
    try {
      const res = await checkIn(workMode);
      if (!res.ok) {
        setCheckInError(res.error ?? "Location is required to check in.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    try {
      await checkOut(!isCheckoutEligible);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[var(--bronze)]">
            {getGreeting()},
          </p>
          <h2 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[var(--foreground)]">
            {user?.name}
          </h2>
        </div>
        <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--bronze)]">
          {formatCurrentDate()} · IST
        </span>
      </div>

      {/* Hero Shift Card */}
      <div className="rh-hero-gradient relative overflow-hidden rounded-3xl p-6 sm:p-7 text-white shadow-[0_14px_34px_rgba(200,30,36,0.22)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              <Clock className="h-3 w-3" />
              {session
                ? session.status === "active"
                  ? session.isLate
                    ? "Active Shift · Late"
                    : "Active Shift · On Time"
                  : session.status === "incomplete"
                    ? "Shift Incomplete"
                    : "Shift Completed"
                : "Ready to Check In"}
            </span>
            <p className="pt-2 text-xs text-white/75">
              Elapsed Work Hours (09:00 AM · 9h Target)
            </p>
            <p className="font-mono text-[36px] sm:text-[42px] font-extrabold leading-none tracking-tight tabular-nums text-white">
              {liveClock}
            </p>
          </div>

          <div className="text-right space-y-1">
            <span className="text-[11px] font-bold tracking-widest uppercase text-white/75">
              RH MINDS
            </span>
            <div className="text-xs text-white/85 tabular-nums">
              In: <strong>{session?.checkInDisplay ?? "—"}</strong> · Out:{" "}
              <strong>{session?.checkOutDisplay ?? "—"}</strong>
            </div>
            <div className="text-[11px] text-white/75">
              Remaining: {formatMinutesToHours(remainingMinutes)} ({progressPct}
              %)
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-white transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Immediate Check-In / Check-Out Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-white/80">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>
              {session
                ? `${session.workMode} · ${
                    session.checkInGps
                      ? "GPS Captured"
                      : "Event location skipped"
                  }`
                : "Event-only GPS captured on punch"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!session && (
              <>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                  aria-label="Work mode"
                  className="h-11 rounded-full border border-white/25 bg-black/30 px-4 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="Office" className="text-black">
                    Office
                  </option>
                  <option value="Remote" className="text-black">
                    Remote
                  </option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCheckIn()}
                  className="h-11 inline-flex items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#141918] shadow-sm transition-transform active:scale-95 hover:bg-neutral-100 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4 text-[#C81E24]" />
                  {busy ? "Fetching Location..." : "Check In"}
                </button>
              </>
            )}

            {session?.status === "active" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckOut()}
                className="h-11 inline-flex items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-[#141918] shadow-sm transition-transform active:scale-95 hover:bg-neutral-100 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 text-[#C81E24]" />
                {busy ? "Checking Out..." : "Check Out"}
              </button>
            )}
          </div>
        </div>

        {checkInError && (
          <div className="mt-3 rounded-xl border border-white/25 bg-black/35 px-3.5 py-2.5 text-xs font-medium text-white">
            {checkInError}
          </div>
        )}
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-4 gap-3">
        {[
          {
            label: "Attendance",
            href: "/dashboard/attendance",
            icon: Clock,
            tone: "bg-[#E8F8EE] text-[#136C3E]",
          },
          {
            label: "Apply Leave",
            href: "/dashboard/leave",
            icon: CalendarPlus,
            tone: "bg-[#FEF4E6] text-[#9A5B13]",
          },
          {
            label: "Leave Status",
            href: "/dashboard/leave",
            icon: CalendarCheck,
            tone: "bg-[#FDECEE] text-[#C81E24]",
          },
          {
            label: "Profile",
            href: "/dashboard/profile",
            icon: User,
            tone: "bg-[var(--surface-inset)] text-[var(--foreground)]",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4 text-center transition-all hover:border-[#C81E24]/40 hover:shadow-xs"
            >
              <span
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:scale-105",
                  item.tone
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-[var(--foreground)] truncate max-w-full">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Activity & Leave Status */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recent Attendance List */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader
            title="Recent Attendance"
            subtitle="Recorded shifts in Asia/Kolkata"
            action={
              <Link
                href="/dashboard/attendance"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C81E24] hover:underline"
              >
                See All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {history.length > 0 && (
            <div className="border-b border-[var(--border-subtle)] bg-[var(--surface-inset)]/40 px-5 py-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                  Recent 7-Day Pulse
                </span>
                <div className="flex items-center gap-3 text-[10px] text-[var(--bronze)]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    On Time
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Late
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#C81E24]" />
                    Absent
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {history
                  .slice(0, 7)
                  .reverse()
                  .map((dayRow) => {
                    const dotColor =
                      dayRow.status === "present"
                        ? "bg-emerald-500"
                        : dayRow.status === "late" ||
                            dayRow.status === "incomplete"
                          ? "bg-amber-500"
                          : dayRow.status === "absent"
                            ? "bg-[#C81E24]"
                            : "bg-[var(--bronze)]/40";
                    return (
                      <div
                        key={`pulse-${dayRow.id}`}
                        title={`${dayRow.date}: ${dayRow.status} (${dayRow.totalHours})`}
                        className="flex flex-col items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] py-2 px-1"
                      >
                        <span className="text-[10px] font-semibold text-[var(--bronze)]">
                          {dayRow.day}
                        </span>
                        <span className={cn("h-2.5 w-2.5 rounded-full", dotColor)} />
                        <span className="text-[10px] font-medium text-[var(--foreground)] tabular-nums">
                          {dayRow.date.split(" ")[0]}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
          {history.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--bronze)]">
                <Clock className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                No shifts recorded yet
              </p>
              <p className="text-xs text-[var(--bronze)] max-w-xs mx-auto">
                Tap Check In above to start your shift and build your attendance
                timeline.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {history.slice(0, 6).map((row) => {
                const iconStyle =
                  row.status === "present"
                    ? "bg-[#E8F8EE] text-[#136C3E]"
                    : row.status === "late" || row.status === "incomplete"
                      ? "bg-[#FEF4E6] text-[#9A5B13]"
                      : "bg-[#FDECEE] text-[#C81E24]";
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--surface-inset)]/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
                          iconStyle
                        )}
                      >
                        <Clock className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--foreground)] truncate">
                          {row.date}
                        </p>
                        <p className="text-xs text-[var(--bronze)] truncate">
                          {row.checkIn} – {row.checkOut} · {row.workMode}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-sm font-bold text-[var(--foreground)] tabular-nums">
                        {row.totalHours}
                      </p>
                      <StatusBadge status={row.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Leave Summary Card */}
        <div className="space-y-4">
          <SectionHeading
            title="Leave Summary"
            action={
              <Link
                href="/dashboard/leave"
                className="text-xs font-semibold text-[#C81E24] hover:underline"
              >
                Apply
              </Link>
            }
          />
          <Card className="overflow-hidden">
            <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] py-4 text-center">
              <div>
                <p className="text-lg font-extrabold text-[var(--foreground)] tabular-nums">
                  {clAvail}d
                </p>
                <p className="text-[11px] font-medium text-[var(--bronze)]">
                  Casual
                </p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-[var(--foreground)] tabular-nums">
                  {slAvail}d
                </p>
                <p className="text-[11px] font-medium text-[var(--bronze)]">
                  Sick
                </p>
              </div>
              <div>
                <p className="text-lg font-extrabold text-[var(--foreground)] tabular-nums">
                  {elAvail}d
                </p>
                <p className="text-[11px] font-medium text-[var(--bronze)]">
                  Earned
                </p>
              </div>
            </div>

            {myLeaves.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--bronze)]">
                No leave applications submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {myLeaves.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        {item.leaveCode} · {item.days}d
                      </p>
                      <p className="text-xs text-[var(--bronze)] truncate">
                        {item.startDate} → {item.endDate}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize shrink-0",
                        item.status === "approved" &&
                          "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]",
                        item.status === "rejected" &&
                          "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
                        (item.status === "pending" ||
                          item.status === "info_requested") &&
                          "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]"
                      )}
                    >
                      {item.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
