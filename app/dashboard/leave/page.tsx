"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileText,
  Palmtree,
  Paperclip,
  RotateCcw,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { uploadPrivateAttachment } from "@/lib/supabase/storage";
import {
  calculateLeaveDuration,
  useLeave,
} from "@/components/providers/leave-provider";
import { useWorkforce } from "@/components/providers/workforce-provider";
import { Card, CardHeader, KpiCard } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { LeaveApplication, LeaveCategoryCode } from "@/types";

export default function EmployeeLeavePage() {
  const { user, isDemo, organizationId, membershipId } = useAuth();
  const { employees } = useWorkforce();
  const {
    applications,
    policies,
    holidays,
    getBalancesForEmployee,
    submitApplication,
    cancelApprovedApplication,
  } = useLeave();

  const [applyOpen, setApplyOpen] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  // Form fields
  const [leaveCode, setLeaveCode] = useState<LeaveCategoryCode>("CL");
  const [startDate, setStartDate] = useState("2026-12-14");
  const [endDate, setEndDate] = useState("2026-12-14");
  const [dayMode, setDayMode] = useState<"full" | "half">("full");
  const [reason, setReason] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentPath, setAttachmentPath] = useState<string | undefined>(
    undefined
  );
  const [contactDuringLeave, setContactDuringLeave] = useState("");

  const [selectedApp, setSelectedApp] = useState<LeaveApplication | null>(null);

  const empId = user?.id ?? "emp-104";
  const empProfile = employees.find((e) => e.id === empId);
  const balances = getBalancesForEmployee(empId);
  const myApps = useMemo(
    () => applications.filter((a) => a.employeeId === empId),
    [applications, empId]
  );

  const totalAvailable = balances
    .filter((b) => b.code !== "LWP")
    .reduce((sum, b) => sum + Math.max(0, b.total - b.used), 0);
  const totalUsed = balances
    .filter((b) => b.code !== "LWP")
    .reduce((sum, b) => sum + b.used, 0);
  const pendingDays = myApps
    .filter((a) => a.status === "pending" || a.status === "info_requested")
    .reduce((sum, a) => sum + a.days, 0);
  const approvedCount = myApps.filter((a) => a.status === "approved").length;

  const activePolicies = useMemo(
    () => policies.filter((p) => p.isActive),
    [policies]
  );
  const selectedPolicy = useMemo(
    () => activePolicies.find((p) => p.code === leaveCode),
    [activePolicies, leaveCode]
  );
  const durationPreview = useMemo(
    () =>
      calculateLeaveDuration(
        startDate,
        endDate,
        dayMode,
        holidays,
        selectedPolicy
      ),
    [startDate, endDate, dayMode, holidays, selectedPolicy]
  );

  const upcomingHolidays = holidays
    .filter((h) => h.isActive)
    .slice(0, 4);

  const openApplyModal = () => {
    setFormError(null);
    setConfirmStep(false);
    setSubmittedId(null);
    setApplyOpen(true);
  };

  const handleReviewBeforeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!durationPreview.valid) {
      setFormError(durationPreview.error ?? "Invalid leave dates.");
      return;
    }
    if (!reason.trim()) {
      setFormError("Please provide a reason for your leave request.");
      return;
    }
    setConfirmStep(true);
  };

  const handleFinalSubmit = () => {
    if (!user) return;
    const res = submitApplication({
      employeeId: user.id,
      employeeName: user.name,
      employeeInitials: user.avatarInitials,
      departmentId: empProfile?.departmentId ?? "dep-prod",
      teamId: empProfile?.teamId ?? "team-core",
      leaveCode,
      startDate,
      endDate,
      dayMode,
      reason,
      attachmentName: attachmentName || undefined,
      attachmentPath,
      contactDuringLeave: contactDuringLeave || undefined,
    });

    if (!res.ok) {
      setConfirmStep(false);
      setFormError(res.error ?? "Could not submit application.");
      return;
    }

    setSubmittedId(res.application?.id ?? "LV-DEMO");
    setReason("");
    setAttachmentName("");
    setAttachmentPath(undefined);
    setContactDuringLeave("");
  };

  return (
    <AppShell title="Leave Management" breadcrumb="Leave">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--foreground)]">
              My Leave &amp; Balances
            </h2>
            <p className="text-[13px] text-[var(--bronze)]">
              Leave balances and applications · Pending requests do not deduct balances until approved.
              approved
            </p>
          </div>

          <button
            type="button"
            onClick={openApplyModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-[#641E26] px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-[#9B4546]/50 hover:bg-[#81343A]"
          >
            <CalendarPlus className="h-4 w-4" />
            Apply for Leave
          </button>
        </div>

        {/* 4 Summary KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label="Available Balance"
            value={`${totalAvailable}d`}
            note="Paid categories (CL + SL + EL)"
            icon={<Calendar className="h-4 w-4" />}
            tone="success"
          />
          <KpiCard
            label="Used Leave"
            value={`${totalUsed}d`}
            note="Approved & deducted"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="neutral"
          />
          <KpiCard
            label="Pending Leave"
            value={`${pendingDays}d`}
            note="Not deducted until approved"
            icon={<Clock className="h-4 w-4" />}
            tone="warning"
          />
          <KpiCard
            label="Approved Requests"
            value={approvedCount}
            note={`${myApps.length} total applications`}
            icon={<FileText className="h-4 w-4" />}
            tone="info"
          />
        </div>

        {/* Leave Category Balances */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {activePolicies.map((pol) => {
            const bal = balances.find((b) => b.code === pol.code) ?? {
              code: pol.code,
              total: pol.annualQuota,
              used: 0,
            };
            const available = Math.max(0, bal.total - bal.used);
            return (
              <Card key={pol.code} variant="obsidian" className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#641E26]/50 px-2 py-0.5 text-[11px] font-bold text-white">
                    {pol.code}
                  </span>
                  <span className="text-[11px] text-[var(--bronze)]">
                    {pol.isPaid ? "Paid" : "Unpaid"}
                  </span>
                </div>
                <p className="mt-2.5 text-[13px] font-semibold text-[var(--foreground)] truncate">
                  {pol.name}
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-[22px] font-bold text-[var(--foreground)] tabular-nums">
                    {available}d
                  </span>
                  <span className="text-[11px] text-[var(--bronze)] tabular-nums">
                    {bal.used}/{bal.total} used
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Applications & Upcoming Holidays */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2 overflow-hidden">
            <CardHeader
              title="Leave History & Pending Applications"
              subtitle="Click any application to view its approval history"
            />
            <div className="divide-y divide-[var(--border)]/70">
              {myApps.length === 0 ? (
                <p className="px-5 py-10 text-center text-[13px] text-[var(--bronze)]">
                  No leave applications submitted yet.
                </p>
              ) : (
                myApps.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => setSelectedApp(app)}
                    className="cursor-pointer px-5 py-4 hover:bg-[#1C1818]/70 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[11px] text-[var(--bronze)]">
                          {app.id}
                        </span>
                        <span className="text-[14px] font-semibold text-[var(--foreground)]">
                          {app.leaveName}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                          app.status === "pending" &&
                            "bg-amber-950/80 text-amber-300",
                          app.status === "info_requested" &&
                            "bg-orange-950/80 text-orange-300",
                          app.status === "approved" &&
                            "bg-emerald-950/80 text-emerald-300",
                          app.status === "rejected" &&
                            "bg-[#641E26]/70 text-[#F5C2C2]",
                          app.status === "cancelled" &&
                            "bg-[var(--surface-inset)] text-[var(--bronze)]"
                        )}
                      >
                        {app.status.replace("_", " ")}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-[var(--bronze)]">
                      <span>
                        {app.startDate === app.endDate
                          ? app.startDate
                          : `${app.startDate} → ${app.endDate}`}
                      </span>
                      <span>·</span>
                      <strong className="text-[var(--foreground)]">
                        {app.days} {app.days === 1 ? "day" : "days"}
                        {app.dayMode === "half" ? " (Half Day)" : ""}
                      </strong>
                      <span>·</span>
                      <span>Submitted {app.submittedAt}</span>
                    </div>

                    <p className="mt-1.5 text-[12px] text-[var(--foreground)]/85">
                      {app.reason}
                    </p>

                    {app.decisionNote && (
                      <p className="mt-2 rounded-lg border border-[#81343A]/40 bg-[#641E26]/20 px-3 py-1.5 text-[12px] text-white">
                        Decision ({app.reviewedBy}): {app.decisionNote}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card variant="obsidian" className="overflow-hidden">
            <CardHeader
              title="Upcoming Holidays"
              subtitle="Excluded from leave day counts"
            />
            <div className="divide-y divide-[var(--border)]/70">
              {upcomingHolidays.map((hol) => (
                <div key={hol.id} className="flex items-start gap-3 px-5 py-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#641E26]/40 text-white">
                    <Palmtree className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--foreground)]">
                      {hol.name}
                    </p>
                    <p className="text-[12px] text-[var(--bronze)]">
                      {hol.day}, {hol.dateLabel}
                    </p>
                    <span className="mt-1 inline-block rounded bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--bronze)]">
                      {hol.type}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Apply for Leave Modal */}
      <AnimatePresence>
        {applyOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setApplyOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[17px] font-semibold text-[var(--foreground)]">
                  Apply for Leave
                </h3>
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="rounded-lg p-1 text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {submittedId ? (
                <div className="py-6 text-center space-y-3">
                  <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-400" />
                  <h4 className="text-[16px] font-bold text-[var(--foreground)]">
                    Application Submitted
                  </h4>
                  <p className="font-mono text-[13px] text-[#9B4546]">
                    ID: {submittedId}
                  </p>
                  <p className="text-[13px] text-[var(--bronze)]">
                    Sent to your reporting manager for approval. Your balance
                    will only be deducted once approved.
                  </p>
                  <button
                    type="button"
                    onClick={() => setApplyOpen(false)}
                    className="mt-2 rounded-lg bg-[#641E26] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#81343A]"
                  >
                    Done
                  </button>
                </div>
              ) : confirmStep ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#81343A]/60 bg-[var(--surface-inset)] p-4 space-y-2 text-[13px]">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[#9B4546]">
                      Confirm Leave Application
                    </p>
                    <div className="flex justify-between">
                      <span className="text-[var(--bronze)]">Category</span>
                      <span className="font-semibold text-[var(--foreground)]">
                        {selectedPolicy?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--bronze)]">Dates</span>
                      <span className="font-semibold text-[var(--foreground)]">
                        {startDate} → {endDate}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--bronze)]">Calculated Duration</span>
                      <span className="font-bold text-[var(--foreground)]">
                        {durationPreview.days} day(s) ({dayMode})
                      </span>
                    </div>
                    <p className="pt-1 text-[12px] text-[var(--bronze)]">
                      Sundays and active company holidays are excluded per
                      policy. Balance is deducted only upon approval.
                    </p>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmStep(false)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] text-[var(--foreground)]"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleFinalSubmit}
                      className="rounded-lg bg-[#641E26] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#81343A]"
                    >
                      Confirm &amp; Submit
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReviewBeforeSubmit} className="space-y-3.5">
                  {formError && (
                    <div className="rounded-lg border border-[#9B4546]/60 bg-[#641E26]/40 px-3 py-2 text-xs text-[#F5C2C2]">
                      {formError}
                    </div>
                  )}

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Leave Type
                    </label>
                    <select
                      value={leaveCode}
                      onChange={(e) => {
                        const next = e.target.value as LeaveCategoryCode;
                        setLeaveCode(next);
                        const pol = activePolicies.find((p) => p.code === next);
                        if (pol && !pol.allowHalfDay) setDayMode("full");
                      }}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                    >
                      {activePolicies.map((p) => {
                        const b = balances.find((x) => x.code === p.code);
                        const avail = b ? b.total - b.used : p.annualQuota;
                        return (
                          <option key={p.code} value={p.code}>
                            {p.name} — {avail}d available
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          if (dayMode === "half") setEndDate(e.target.value);
                        }}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        required
                        value={endDate}
                        disabled={dayMode === "half"}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Duration Type
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDayMode("full")}
                        className={cn(
                          "rounded-lg border py-2 text-[13px] font-medium",
                          dayMode === "full"
                            ? "border-[#9B4546] bg-[#641E26]/40 text-white"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--bronze)]"
                        )}
                      >
                        Full Day(s)
                      </button>
                      <button
                        type="button"
                        disabled={!selectedPolicy?.allowHalfDay}
                        onClick={() => {
                          setDayMode("half");
                          setEndDate(startDate);
                        }}
                        className={cn(
                          "rounded-lg border py-2 text-[13px] font-medium disabled:opacity-40",
                          dayMode === "half"
                            ? "border-[#9B4546] bg-[#641E26]/40 text-white"
                            : "border-[var(--border)] bg-[var(--surface-inset)] text-[var(--bronze)]"
                        )}
                      >
                        Half Day (0.5d)
                      </button>
                    </div>
                  </div>

                  {/* Live Duration Preview */}
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-[12px] flex items-center justify-between">
                    <span className="text-[var(--bronze)]">
                      Calculated Leave Duration:
                    </span>
                    <span
                      className={cn(
                        "font-semibold",
                        durationPreview.valid
                          ? "text-[var(--foreground)]"
                          : "text-[#F5C2C2]"
                      )}
                    >
                      {durationPreview.valid
                        ? `${durationPreview.days} working day(s)`
                        : durationPreview.error}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                      Reason
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain your leave request..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                        Supporting Document
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[12px] text-[var(--bronze)] hover:border-[#81343A]">
                        <Paperclip className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {attachmentName || "Choose file..."}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) {
                              setAttachmentName("");
                              setAttachmentPath(undefined);
                              return;
                            }
                            if (!isDemo && organizationId) {
                              const uploaded = await uploadPrivateAttachment(
                                organizationId,
                                "leave",
                                file,
                                membershipId ?? undefined
                              );
                              if (!uploaded.ok) {
                                setFormError(
                                  uploaded.error ?? "Document upload failed."
                                );
                                return;
                              }
                              setAttachmentPath(uploaded.path);
                            }
                            setFormError(null);
                            setAttachmentName(file.name);
                          }}
                        />
                      </label>
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--foreground)] mb-1">
                        Contact During Absence
                      </label>
                      <input
                        type="text"
                        value={contactDuringLeave}
                        onChange={(e) => setContactDuringLeave(e.target.value)}
                        placeholder="Optional phone / backup"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setApplyOpen(false)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] text-[var(--foreground)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#641E26] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#81343A]"
                    >
                      Review Application
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Application Detail & Audit Trail Modal */}
      <AnimatePresence>
        {selectedApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setSelectedApp(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-mono text-[11px] text-[var(--bronze)]">
                    {selectedApp.id}
                  </p>
                  <h3 className="text-[16px] font-bold text-[var(--foreground)]">
                    {selectedApp.leaveName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="rounded-lg p-1 text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-inset)] p-3.5 text-[12px]">
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Dates</span>
                  <span className="font-medium text-[var(--foreground)]">
                    {selectedApp.startDate} → {selectedApp.endDate}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Duration</span>
                  <span className="font-semibold text-[var(--foreground)]">
                    {selectedApp.days} day(s) ({selectedApp.dayMode})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bronze)]">Status</span>
                  <span className="font-semibold capitalize text-[var(--foreground)]">
                    {selectedApp.status.replace("_", " ")}
                  </span>
                </div>
                {selectedApp.attachmentName && (
                  <div className="flex justify-between">
                    <span className="text-[var(--bronze)]">Attachment</span>
                    <span className="text-[var(--foreground)]">
                      {selectedApp.attachmentName}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)] mb-2">
                  Audit Trail
                </p>
                <div className="space-y-2">
                  {selectedApp.auditTrail.map((entry, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[12px]"
                    >
                      <p className="font-semibold text-[var(--foreground)]">
                        {entry.action} · {entry.by}
                      </p>
                      <p className="text-[11px] text-[var(--bronze)]">{entry.at}</p>
                      {entry.note && (
                        <p className="mt-1 text-[var(--foreground)]/90">{entry.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {selectedApp.status === "approved" && (
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      cancelApprovedApplication(
                        selectedApp.id,
                        user?.name ?? "Employee",
                        "Cancelled by employee"
                      );
                      setSelectedApp(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#81343A] bg-[#641E26]/40 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#641E26]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Cancel Approved Leave (Restore Balance)
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
