"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  MessageSquarePlus,
  ShieldAlert,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { useLeave } from "@/components/providers/leave-provider";
import { useWorkforce } from "@/components/providers/workforce-provider";
import { Avatar, Card, CardHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export default function LeaveApprovalsPage() {
  const { user } = useAuth();
  const { employees } = useWorkforce();
  const { applications, getBalancesForEmployee, reviewApplication } =
    useLeave();

  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected" | "info_requested"
  >("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const directIds = useMemo(
    () =>
      new Set(
        employees
          .filter((e) => e.managerId === user?.id)
          .map((e) => e.id)
      ),
    [employees, user?.id]
  );

  const scopedApps = useMemo(() => {
    const base =
      user?.role === "owner_admin"
        ? applications
        : applications.filter((a) => directIds.has(a.employeeId));
    return statusFilter === "all"
      ? base
      : base.filter((a) => a.status === statusFilter);
  }, [applications, directIds, user?.role, statusFilter]);

  if (user?.role !== "owner_admin") {
    return (
      <AppShell title="Leave Approvals" breadcrumb="Access Restricted">
        <Card className="p-8 text-center max-w-md mx-auto mt-6">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#9B4546]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[var(--foreground)]">
            Admin Access Only
          </h2>
          <p className="mt-1 text-[13px] text-[var(--bronze)]">
            Leave approval queues are restricted to organization Admins.
          </p>
        </Card>
      </AppShell>
    );
  }

  const handleDecision = (
    id: string,
    decision: "approved" | "rejected" | "info_requested"
  ) => {
    setActionError(null);
    const res = reviewApplication(
      id,
      decision,
      user?.name ?? "Manager",
      notes[id] ?? ""
    );
    if (!res.ok) {
      setActionError(res.error ?? "Unable to process decision.");
    }
  };

  return (
    <AppShell title="Leave Approvals" breadcrumb="Leave Approvals">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--foreground)]">
              Team Leave Approvals
            </h2>
            <p className="text-[13px] text-[var(--bronze)]">
              {user?.role === "owner_admin"
                ? "Organization-wide approval queue"
                : `Scoped to direct reports of ${user?.name}`}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                "all",
                "pending",
                "info_requested",
                "approved",
                "rejected",
              ] as const
            ).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[12px] font-medium capitalize transition-colors",
                  statusFilter === f
                    ? "bg-[#641E26] text-white"
                    : "bg-[var(--surface)] border border-[var(--border)] text-[var(--bronze)] hover:text-[var(--foreground)]"
                )}
              >
                {f.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {actionError && (
          <div className="rounded-lg border border-[#9B4546]/60 bg-[#641E26]/40 px-4 py-2.5 text-xs text-[#F5C2C2]">
            {actionError}
          </div>
        )}

        <Card className="overflow-hidden">
          <CardHeader
            title="Leave Applications"
            subtitle={`${scopedApps.length} application(s) shown · Approving deducts balance immediately`}
          />
          <div className="divide-y divide-[var(--border)]/70">
            {scopedApps.length === 0 ? (
              <p className="px-5 py-10 text-center text-[13px] text-[var(--bronze)]">
                No leave applications match this filter.
              </p>
            ) : (
              scopedApps.map((app) => {
                const empBal = getBalancesForEmployee(app.employeeId);
                const catBal = empBal.find((b) => b.code === app.leaveCode);
                const available = catBal ? catBal.total - catBal.used : 0;
                const isFinalized =
                  app.status === "approved" ||
                  app.status === "rejected" ||
                  app.status === "cancelled";

                return (
                  <div key={app.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar initials={app.employeeInitials} size="md" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold text-[var(--foreground)]">
                              {app.employeeName}
                            </p>
                            <span className="font-mono text-[11px] text-[var(--bronze)]">
                              {app.id}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--bronze)]">
                            {app.leaveName} ·{" "}
                            <strong className="text-[var(--foreground)]">
                              {app.days} day(s)
                            </strong>{" "}
                            ({app.startDate} → {app.endDate})
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-2.5 py-1 text-[11px] text-[var(--bronze)]">
                          Balance:{" "}
                          <strong className="text-[var(--foreground)]">
                            {available}d
                          </strong>{" "}
                          {app.leaveCode}
                        </span>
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
                    </div>

                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-inset)] p-3.5 text-[12px] space-y-1">
                      <p className="text-[var(--foreground)]">{app.reason}</p>
                      <p className="text-[var(--bronze)]">
                        Submitted: {app.submittedAt}
                        {app.attachmentName
                          ? ` · Attachment: ${app.attachmentName}`
                          : ""}
                        {app.contactDuringLeave
                          ? ` · Contact: ${app.contactDuringLeave}`
                          : ""}
                      </p>
                    </div>

                    {/* Audit History */}
                    {app.auditTrail.length > 1 && (
                      <div className="space-y-1 text-[11px] text-[var(--bronze)]">
                        {app.auditTrail.slice(1).map((ev, i) => (
                          <p key={i}>
                            • <strong className="text-[var(--foreground)]">{ev.action}</strong>{" "}
                            by {ev.by} ({ev.at})
                            {ev.note ? ` — "${ev.note}"` : ""}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Decision Controls (disabled once approved/rejected) */}
                    {!isFinalized && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={notes[app.id] ?? ""}
                          onChange={(e) =>
                            setNotes((prev) => ({
                              ...prev,
                              [app.id]: e.target.value,
                            }))
                          }
                          placeholder="Add decision note or info request..."
                          className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[12px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecision(app.id, "approved")}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-emerald-600"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDecision(app.id, "info_requested")
                            }
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-1.5 text-[12px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            Request Info
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(app.id, "rejected")}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#81343A] bg-[#641E26]/50 px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#641E26]"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
