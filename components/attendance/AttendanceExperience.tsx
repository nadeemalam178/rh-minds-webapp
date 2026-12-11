"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileEdit,
  Laptop,
  List,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useAttendance } from "@/components/providers/attendance-provider";
import { AttendanceProgressRing } from "@/components/attendance/AttendanceProgressRing";
import { Card, CardHeader, StatusBadge } from "@/components/ui/primitives";
import { cn, formatCurrentDate, formatMinutesToHours } from "@/lib/utils";
import type {
  AttendanceRecord,
  AttendanceStatus,
  CorrectionType,
  GpsCaptureState,
  WorkMode,
} from "@/types";

const STATUS_FILTERS: { key: "all" | AttendanceStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "present", label: "Present" },
  { key: "late", label: "Late" },
  { key: "incomplete", label: "Incomplete" },
  { key: "absent", label: "Absent" },
  { key: "weekly_off", label: "Weekly Off" },
  { key: "holiday", label: "Holiday" },
];

const MONTHS = [
  { key: "2026-12", label: "December 2026", days: 31, startOffset: 2 },
  { key: "2026-11", label: "November 2026", days: 30, startOffset: 0 },
];

function GpsStatusPill({ state }: { state: GpsCaptureState }) {
  const map: Record<GpsCaptureState, { label: string; classes: string }> = {
    permission_required: {
      label: "Permission required",
      classes: "bg-[#1C1818] text-[var(--bronze)] border border-[var(--border)]",
    },
    capturing: {
      label: "Capturing location...",
      classes: "bg-[#641E26]/40 text-white border border-[#9B4546]/50",
    },
    captured: {
      label: "Location captured",
      classes: "bg-emerald-950/80 text-emerald-300 border border-emerald-800/50",
    },
    permission_denied: {
      label: "Permission denied",
      classes: "bg-amber-950/80 text-amber-300 border border-amber-800/50",
    },
    unavailable: {
      label: "Location unavailable",
      classes: "bg-[#1C1818] text-[var(--bronze)] border border-[var(--border)]",
    },
  };

  const { label, classes } = map[state];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        classes
      )}
    >
      <Navigation className="h-3 w-3" />
      {label}
    </span>
  );
}

export function AttendanceExperience() {
  const { user } = useAuth();
  const {
    session,
    elapsedMinutes,
    elapsedSeconds,
    remainingMinutes,
    isCheckoutEligible,
    gpsState,
    history,
    orgHistory,
    corrections,
    checkIn,
    checkOut,
    submitCorrection,
    reviewCorrection,
  } = useAttendance();

  const [selectedMode, setSelectedMode] = useState<WorkMode>("Office");
  const [confirmModal, setConfirmModal] = useState<
    null | "checkin" | "checkout" | "early_checkout"
  >(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [orgSearch, setOrgSearch] = useState("");
  const [orgStatusFilter, setOrgStatusFilter] = useState<
    "all" | AttendanceStatus
  >("all");

  const [historyView, setHistoryView] = useState<"calendar" | "list">("list");
  const [monthIdx, setMonthIdx] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | AttendanceStatus>(
    "all"
  );
  const [selectedRecord, setSelectedRecord] =
    useState<AttendanceRecord | null>(null);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corDateKey, setCorDateKey] = useState("2026-12-03");
  const [corType, setCorType] = useState<CorrectionType>("Missed Check-Out");
  const [corChange, setCorChange] = useState(
    "Adjust check-out to 06:20 PM (9h 10m)"
  );
  const [corReason, setCorReason] = useState("");
  const [corSuccess, setCorSuccess] = useState(false);
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>(
    {}
  );

  const activeMonth = MONTHS[monthIdx];

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesMonth = item.dateKey.startsWith(activeMonth.key);
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;
      return matchesMonth && matchesStatus;
    });
  }, [history, activeMonth.key, statusFilter]);

  const filteredOrgHistory = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    return orgHistory.filter((row) => {
      const matchesQuery =
        !q ||
        row.employeeName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q);
      const matchesStatus =
        orgStatusFilter === "all" || row.status === orgStatusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [orgHistory, orgSearch, orgStatusFilter]);

  const calendarDays = useMemo(() => {
    const cells: {
      dayNum: number | null;
      dateKey: string;
      record?: AttendanceRecord;
    }[] = [];
    for (let i = 0; i < activeMonth.startOffset; i++) {
      cells.push({ dayNum: null, dateKey: `empty-${i}` });
    }
    for (let d = 1; d <= activeMonth.days; d++) {
      const dateKey = `${activeMonth.key}-${String(d).padStart(2, "0")}`;
      const record = history.find((r) => r.dateKey === dateKey);
      cells.push({ dayNum: d, dateKey, record });
    }
    return cells;
  }, [activeMonth, history]);

  const isActive = session?.status === "active";
  const isCompleted = session?.status === "completed";
  const isIncomplete = session?.status === "incomplete";

  const handleConfirmAction = async () => {
    const action = confirmModal;
    if (action === "checkin") {
      setCheckInBusy(true);
      setCheckInError(null);
      try {
        const res = await checkIn(selectedMode);
        if (!res.ok) {
          setCheckInError(res.error ?? "Location is required to check in.");
          return;
        }
        setConfirmModal(null);
      } finally {
        setCheckInBusy(false);
      }
      return;
    }

    setConfirmModal(null);
    if (action === "checkout") {
      await checkOut(false);
    } else if (action === "early_checkout") {
      await checkOut(true);
    }
  };

  const handleCorrectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !corReason.trim() || !corChange.trim()) return;
    const matched = history.find((h) => h.dateKey === corDateKey);
    submitCorrection({
      dateKey: corDateKey,
      dateLabel: matched?.date ?? corDateKey,
      correctionType: corType,
      originalSummary: matched
        ? `${matched.checkIn} – ${matched.checkOut} (${matched.totalHours} · ${matched.status})`
        : "No recorded shift",
      requestedChange: corChange.trim(),
      reason: corReason.trim(),
      employeeId: user.id,
      employeeName: user.name,
      employeeInitials: user.avatarInitials,
      team: user.team,
    });
    setCorReason("");
    setCorSuccess(true);
    setTimeout(() => {
      setCorSuccess(false);
      setCorrectionOpen(false);
    }, 900);
  };

  const isManagerOrAdmin = user?.role === "owner_admin";

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] sm:text-[13px] font-medium text-[var(--bronze)]">
            {formatCurrentDate()}
          </p>
          <h2 className="mt-0.5 text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--foreground)]">
            Smart Attendance
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--bronze)]">
            Flexible shift · 9h (540m) target · Late strictly after 09:30 ·
            Sunday weekly off
          </p>
        </div>

        {!isManagerOrAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCorrectionOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
            >
              <FileEdit className="h-4 w-4 text-[#9B4546]" />
              Request Correction
            </button>
          </div>
        )}
      </div>

      {/* Main Attendance Hero Grid (Employees Only) */}
      {!isManagerOrAdmin && (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Live Timer & Check-In/Out Hero Card */}
        <Card variant="oxblood" className="lg:col-span-2 p-5 sm:p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex justify-center md:justify-start">
              <AttendanceProgressRing
                elapsedSeconds={elapsedSeconds}
                isActive={Boolean(isActive)}
                isCompleted={Boolean(isCompleted)}
                isIncomplete={Boolean(isIncomplete)}
              />
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[var(--foreground)]">
                  Today&apos;s Session
                </span>
                {session ? (
                  <StatusBadge
                    status={
                      session.status === "incomplete"
                        ? "incomplete"
                        : session.isLate
                          ? "late"
                          : "present"
                    }
                  />
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[#1C1818] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--bronze)]">
                    Not Checked In
                  </span>
                )}
              </div>

              <div>
                <p className="text-[12px] font-medium text-[var(--bronze)] mb-2">
                  Work Mode {isActive && "(Locked for active shift)"}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {(["Office", "Remote"] as WorkMode[]).map((mode) => {
                    const activeMode =
                      (session ? session.workMode : selectedMode) === mode;
                    const Icon = mode === "Office" ? Building2 : Laptop;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={Boolean(session)}
                        onClick={() => setSelectedMode(mode)}
                        className={cn(
                          "flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[13px] font-medium transition-all",
                          activeMode
                            ? "border-[#9B4546] bg-[#641E26]/45 text-white"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--bronze)] hover:text-[var(--foreground)]",
                          session && "opacity-75 cursor-not-allowed"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-inset)]/80 p-3 text-center">
                <div>
                  <p className="text-[11px] text-[var(--bronze)]">Check-In</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[var(--foreground)] tabular-nums">
                    {session?.checkInDisplay ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--bronze)]">Remaining</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[var(--foreground)] tabular-nums">
                    {session
                      ? isCheckoutEligible
                        ? "0h 00m"
                        : formatMinutesToHours(remainingMinutes)
                      : "9h 00m"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--bronze)]">Check-Out</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[var(--foreground)] tabular-nums">
                    {session?.checkOutDisplay ?? "—"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {!session && (
                  <button
                    type="button"
                    onClick={() => setConfirmModal("checkin")}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#641E26] px-4 py-2.5 text-[14px] font-semibold text-white ring-1 ring-[#9B4546]/60 transition-colors hover:bg-[#81343A]"
                  >
                    <LogIn className="h-4 w-4" />
                    Check In ({selectedMode})
                  </button>
                )}

                {isActive && (
                  <>
                    <button
                      type="button"
                      disabled={!isCheckoutEligible}
                      onClick={() => setConfirmModal("checkout")}
                      className={cn(
                        "inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[14px] font-semibold transition-colors",
                        isCheckoutEligible
                          ? "bg-emerald-700 text-white hover:bg-emerald-600"
                          : "bg-[var(--surface-inset)] border border-[var(--border)] text-[var(--bronze)]/60 cursor-not-allowed"
                      )}
                    >
                      <LogOut className="h-4 w-4" />
                      {isCheckoutEligible
                        ? "Check Out (9h Complete)"
                        : `Locked (${formatMinutesToHours(remainingMinutes)} left)`}
                    </button>

                    {!isCheckoutEligible && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal("early_checkout")}
                        className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-orange-700/60 bg-orange-950/60 px-3.5 py-2.5 text-[13px] font-medium text-orange-300 hover:bg-orange-950"
                      >
                        Early Exit
                      </button>
                    )}
                  </>
                )}

                {(isCompleted || isIncomplete) && (
                  <div
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-medium",
                      isCompleted
                        ? "border-emerald-800/60 bg-emerald-950/60 text-emerald-300"
                        : "border-orange-800/60 bg-orange-950/60 text-orange-300"
                    )}
                  >
                    {isCompleted ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        9-hour shift completed ({formatMinutesToHours(elapsedMinutes)})
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        Recorded as Incomplete ({formatMinutesToHours(elapsedMinutes)} / 9h)
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* GPS & Policy Status Card */}
        <Card variant="obsidian" className="p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--foreground)]">
                Location Capture
              </span>
              <GpsStatusPill state={gpsState} />
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[#141111] p-3.5 space-y-2 text-[12px]">
              {session?.checkInGps ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--bronze)]">Check-In Coords</span>
                    <span className="font-mono font-medium text-[var(--foreground)]">
                      {session.checkInGps.latitude}, {session.checkInGps.longitude}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--bronze)]">Accuracy</span>
                    <span className="font-medium text-[var(--foreground)]">
                      ±{session.checkInGps.accuracy}m ({session.checkInGps.source})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--bronze)]">Captured At</span>
                    <span className="font-medium text-[var(--foreground)]">
                      {session.checkInGps.capturedAt}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-start gap-2.5 text-[var(--bronze)]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9B4546]" />
                  <p>
                    Location is captured once at check-in and once at check-out
                    when browser permission is granted. No continuous tracking.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-3 text-[11px] leading-relaxed text-[var(--bronze)]">
            Location is captured once at check-in and check-out when permission
            is granted.
          </div>
        </Card>
      </div>
      )}

      {isManagerOrAdmin && (
        <Card className="overflow-hidden">
          <CardHeader
            title="Organization Attendance Records"
            subtitle="Daily check-ins & history across all employees (Asia/Kolkata)"
          />
          <div className="flex flex-col sm:flex-row gap-2.5 border-b border-[var(--border)] px-5 py-3 bg-[var(--surface-inset)]/40">
            <input
              type="text"
              value={orgSearch}
              onChange={(e) => setOrgSearch(e.target.value)}
              placeholder="Search employee name or code..."
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--bronze)] focus:outline-none focus:border-[#9B4546]"
            />
            <select
              value={orgStatusFilter}
              onChange={(e) =>
                setOrgStatusFilter(e.target.value as "all" | AttendanceStatus)
              }
              aria-label="Filter organization attendance by status"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] text-[var(--foreground)] focus:outline-none"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          {filteredOrgHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--bronze)]">
              No organization attendance records match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-inset)] text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                    <th className="px-4 py-2.5">Employee</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Check-In</th>
                    <th className="px-4 py-2.5">Check-Out</th>
                    <th className="px-4 py-2.5">Hours</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[13px]">
                  {filteredOrgHistory.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[var(--surface-inset)]/60"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="font-semibold text-[var(--foreground)]">
                          {row.employeeName}
                        </p>
                        <p className="text-[11px] text-[var(--bronze)]">
                          {row.employeeCode} · {row.workMode}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-[var(--foreground)]">
                        {row.dateLabel}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-[var(--foreground)] tabular-nums">
                        {row.checkIn}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-[var(--foreground)] tabular-nums">
                        {row.checkOut}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap font-medium text-[var(--foreground)] tabular-nums">
                        {row.totalHours}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Monthly Attendance History (Employees Only) */}
      {!isManagerOrAdmin && (
      <Card className="overflow-hidden">
        <CardHeader
          title="Monthly Attendance History"
          subtitle="Click any day to inspect full check-in, duration & GPS details"
          action={
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] p-0.5">
              <button
                type="button"
                onClick={() => setHistoryView("list")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
                  historyView === "list"
                    ? "bg-[#641E26] text-white"
                    : "text-[var(--bronze)] hover:text-[var(--foreground)]"
                )}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setHistoryView("calendar")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
                  historyView === "calendar"
                    ? "bg-[#641E26] text-white"
                    : "text-[var(--bronze)] hover:text-[var(--foreground)]"
                )}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
          }
        />

        <div className="flex flex-col gap-3 border-b border-[var(--border)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={monthIdx >= MONTHS.length - 1}
              onClick={() => setMonthIdx((i) => Math.min(MONTHS.length - 1, i + 1))}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] text-[var(--foreground)] hover:border-[#81343A] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-32 text-center text-[13px] font-semibold text-[var(--foreground)]">
              {activeMonth.label}
            </span>
            <button
              type="button"
              disabled={monthIdx <= 0}
              onClick={() => setMonthIdx((i) => Math.max(0, i - 1))}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] text-[var(--foreground)] hover:border-[#81343A] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors",
                  statusFilter === f.key
                    ? "bg-[#641E26] text-white"
                    : "bg-[var(--surface-inset)] text-[var(--bronze)] hover:text-[var(--foreground)]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {historyView === "calendar" ? (
          <div className="p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase text-[var(--bronze)] mb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell) => {
                if (!cell.dayNum) {
                  return <div key={cell.dateKey} className="h-14 sm:h-16" />;
                }
                const rec = cell.record;
                const matchesFilter =
                  !rec ||
                  statusFilter === "all" ||
                  rec.status === statusFilter;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={!rec}
                    onClick={() => rec && setSelectedRecord(rec)}
                    className={cn(
                      "flex h-14 sm:h-16 flex-col items-start justify-between rounded-lg border p-1.5 sm:p-2 text-left transition-all",
                      rec
                        ? "border-[var(--border)] bg-[var(--surface-inset)] hover:border-[#9B4546] cursor-pointer"
                        : "border-[#2B2323] bg-[#151212] text-[var(--bronze)]/40 cursor-default",
                      !matchesFilter && "opacity-30"
                    )}
                  >
                    <span className="text-[11px] font-semibold text-[var(--foreground)]">
                      {cell.dayNum}
                    </span>
                    {rec && (
                      <span
                        className={cn(
                          "w-full truncate rounded px-1 py-0.5 text-[9px] sm:text-[10px] font-semibold capitalize",
                          rec.status === "present" &&
                            "bg-emerald-950/80 text-emerald-300",
                          rec.status === "late" && "bg-amber-950/80 text-amber-300",
                          rec.status === "incomplete" &&
                            "bg-orange-950/80 text-orange-300",
                          rec.status === "absent" &&
                            "bg-[#641E26]/70 text-[#F5C2C2]",
                          rec.status === "weekly_off" &&
                            "bg-[var(--surface)] text-[var(--bronze)]",
                          rec.status === "holiday" &&
                            "bg-[#4A1C21]/70 text-[var(--foreground)]"
                        )}
                      >
                        {rec.status.replace("_", " ")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[#1C1818] text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5">Check-In</th>
                  <th className="px-4 py-2.5">Check-Out</th>
                  <th className="px-4 py-2.5">Duration</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/70 text-[13px]">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[var(--bronze)]"
                    >
                      No records match this filter in {activeMonth.label}.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedRecord(row)}
                      className="cursor-pointer hover:bg-[#1C1818]/70 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-[var(--foreground)]">
                          {row.date}
                        </p>
                        <p className="text-[11px] text-[var(--bronze)]">
                          {row.day} · {row.location}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[var(--bronze)]">
                        {row.workMode}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[var(--foreground)] tabular-nums">
                        {row.checkIn}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[var(--foreground)] tabular-nums">
                        {row.checkOut}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-[var(--foreground)] tabular-nums">
                        {row.totalHours}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      )}

      {/* Attendance Correction Requests */}
      <Card variant="obsidian" className="overflow-hidden">
        <CardHeader
          title="Attendance Correction Requests"
          subtitle="Verified log — approved corrections are recorded alongside original entries"
          action={
            !isManagerOrAdmin ? (
              <button
                type="button"
                onClick={() => setCorrectionOpen(true)}
                className="text-[13px] font-medium text-[#9B4546] hover:text-[var(--foreground)]"
              >
                + New request
              </button>
            ) : undefined
          }
        />
        <div className="divide-y divide-[var(--border)]/70">
          {corrections.map((cor) => (
            <div key={cor.id} className="p-4 sm:p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-semibold text-[var(--foreground)]">
                    {cor.employeeName}
                  </span>
                  <span className="rounded bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--bronze)]">
                    {cor.correctionType}
                  </span>
                  <span className="text-[12px] text-[var(--bronze)]">
                    {cor.dateLabel}
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                    cor.status === "pending" && "bg-amber-950/80 text-amber-300",
                    cor.status === "approved" &&
                      "bg-emerald-950/80 text-emerald-300",
                    cor.status === "rejected" &&
                      "bg-[#641E26]/70 text-[#F5C2C2]"
                  )}
                >
                  {cor.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg bg-[#141111] border border-[var(--border)] p-3 text-[12px]">
                <div>
                  <span className="font-medium text-[var(--bronze)]">Original: </span>
                  <span className="text-[var(--foreground)]">{cor.originalSummary}</span>
                </div>
                <div>
                  <span className="font-medium text-[var(--bronze)]">
                    Requested:{" "}
                  </span>
                  <span className="font-semibold text-[var(--foreground)]">
                    {cor.requestedChange}
                  </span>
                </div>
              </div>

              <p className="text-[12px] text-[var(--bronze)]">
                <span className="font-medium text-[var(--foreground)]">Reason: </span>
                {cor.reason}
              </p>

              {cor.decisionNote && (
                <p className="text-[12px] text-white bg-[#641E26]/25 rounded-lg px-3 py-2 border border-[#81343A]/50">
                  <span className="font-semibold">
                    Manager Decision ({cor.reviewedBy}):{" "}
                  </span>
                  {cor.decisionNote}
                </p>
              )}

              {isManagerOrAdmin && cor.status === "pending" && (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={decisionNotes[cor.id] ?? ""}
                    onChange={(e) =>
                      setDecisionNotes((prev) => ({
                        ...prev,
                        [cor.id]: e.target.value,
                      }))
                    }
                    placeholder="Add decision note (optional)..."
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-[12px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reviewCorrection(
                          cor.id,
                          "approved",
                          user?.name ?? "Manager",
                          decisionNotes[cor.id] ?? ""
                        )
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-emerald-600"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        reviewCorrection(
                          cor.id,
                          "rejected",
                          user?.name ?? "Manager",
                          decisionNotes[cor.id] ?? ""
                        )
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#81343A] bg-[#641E26]/40 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#641E26]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setConfirmModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    confirmModal === "early_checkout"
                      ? "bg-orange-950 text-orange-300"
                      : "bg-[#641E26] text-white"
                  )}
                >
                  {confirmModal === "early_checkout" ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : (
                    <Clock className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[var(--foreground)]">
                    {confirmModal === "checkin" &&
                      `Confirm ${selectedMode} Check-In`}
                    {confirmModal === "checkout" && "Confirm Shift Check-Out"}
                    {confirmModal === "early_checkout" &&
                      "Confirm Early / Incomplete Check-Out"}
                  </h3>
                  <p className="mt-1 text-[13px] text-[var(--bronze)] leading-relaxed">
                    {confirmModal === "checkin" &&
                      "Your browser timestamp and GPS location are required to check in. Check-ins strictly after 09:30 are marked Late."}
                    {confirmModal === "checkout" &&
                      "You have completed the 9-hour (540m) daily requirement. Your shift will be marked completed."}
                    {confirmModal === "early_checkout" &&
                      `You still have ${formatMinutesToHours(
                        remainingMinutes
                      )} remaining. Checking out now will record today as Incomplete.`}
                  </p>
                </div>
              </div>

              {confirmModal === "checkin" && checkInError && (
                <div className="mt-4 rounded-xl border border-amber-700/60 bg-amber-950/60 px-3.5 py-2.5 text-[12px] text-amber-200">
                  {checkInError}
                </div>
              )}

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={checkInBusy}
                  onClick={() => {
                    setCheckInError(null);
                    setConfirmModal(null);
                  }}
                  className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] font-medium text-[var(--foreground)] hover:bg-[#211C1C] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={checkInBusy}
                  onClick={handleConfirmAction}
                  className={cn(
                    "min-h-[40px] rounded-lg px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-60",
                    confirmModal === "early_checkout"
                      ? "bg-orange-700 hover:bg-orange-600"
                      : "bg-[#641E26] hover:bg-[#81343A]"
                  )}
                >
                  {checkInBusy
                    ? "Fetching Location..."
                    : confirmModal === "checkin" && checkInError
                      ? "Retry Location & Check In"
                      : "Confirm"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Date Detail Modal */}
      <AnimatePresence>
        {selectedRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setSelectedRecord(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[16px] font-semibold text-[var(--foreground)]">
                    {selectedRecord.date}
                  </h3>
                  <p className="text-[12px] text-[var(--bronze)]">
                    {selectedRecord.day} · {selectedRecord.location}
                  </p>
                </div>
                <StatusBadge status={selectedRecord.status} />
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border)] p-4 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Work Mode</span>
                  <span className="font-medium text-[var(--foreground)]">
                    {selectedRecord.workMode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Check-In</span>
                  <span className="font-medium text-[var(--foreground)]">
                    {selectedRecord.checkIn}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Check-Out</span>
                  <span className="font-medium text-[var(--foreground)]">
                    {selectedRecord.checkOut}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Elapsed Duration</span>
                  <span className="font-semibold text-[var(--foreground)]">
                    {selectedRecord.totalHours}
                  </span>
                </div>
                {selectedRecord.gpsSummary && (
                  <div className="flex justify-between gap-3">
                    <span className="text-[var(--bronze)]">GPS (Client)</span>
                    <span className="font-mono text-[11px] text-[var(--foreground)]/90 text-right">
                      {selectedRecord.gpsSummary}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCorDateKey(selectedRecord.dateKey);
                    setSelectedRecord(null);
                    setCorrectionOpen(true);
                  }}
                  className="text-[13px] font-medium text-[#9B4546] hover:text-[var(--foreground)]"
                >
                  Request correction for this date
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--foreground)] hover:bg-[#211C1C]"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Request Correction Modal */}
      <AnimatePresence>
        {correctionOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setCorrectionOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[16px] font-semibold text-[var(--foreground)]">
                  Submit Attendance Correction
                </h3>
                <button
                  type="button"
                  onClick={() => setCorrectionOpen(false)}
                  className="rounded-lg p-1 text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {corSuccess ? (
                <div className="py-8 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                  <p className="mt-2 text-[14px] font-semibold text-[var(--foreground)]">
                    Correction Request Submitted
                  </p>
                  <p className="text-[12px] text-[var(--bronze)]">
                    Submitted for manager review.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleCorrectionSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Affected Date
                    </label>
                    <select
                      value={corDateKey}
                      onChange={(e) => setCorDateKey(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    >
                      {history.map((h) => (
                        <option key={h.id} value={h.dateKey}>
                          {h.date} ({h.status.replace("_", " ")})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Correction Type
                    </label>
                    <select
                      value={corType}
                      onChange={(e) =>
                        setCorType(e.target.value as CorrectionType)
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    >
                      <option value="Missed Check-Out">Missed Check-Out</option>
                      <option value="Missed Check-In">Missed Check-In</option>
                      <option value="Late Justification">
                        Late Justification
                      </option>
                      <option value="Work Mode Update">Work Mode Update</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Requested Correction
                    </label>
                    <input
                      type="text"
                      required
                      value={corChange}
                      onChange={(e) => setCorChange(e.target.value)}
                      placeholder="e.g. Adjust check-out to 06:20 PM"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Reason
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={corReason}
                      onChange={(e) => setCorReason(e.target.value)}
                      placeholder="Explain why this adjustment is needed..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setCorrectionOpen(false)}
                      className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] font-medium text-[var(--foreground)] hover:bg-[#211C1C]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[40px] rounded-lg bg-[#641E26] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#81343A]"
                    >
                      Submit Request
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
