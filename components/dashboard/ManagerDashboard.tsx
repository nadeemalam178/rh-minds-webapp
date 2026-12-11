"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Check,
  Clock,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useAttendance } from "@/components/providers/attendance-provider";
import { useLeave } from "@/components/providers/leave-provider";
import { useWorkforce } from "@/components/providers/workforce-provider";
import { useAnnouncements } from "@/components/providers/announcements-provider";
import { useMessages } from "@/components/providers/messages-provider";
import {
  Avatar,
  Card,
  CardHeader,
  KpiCard,
  SectionHeading,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatCurrentDate } from "@/lib/utils";

export function ManagerDashboard() {
  const { user } = useAuth();
  const { corrections, reviewCorrection } = useAttendance();
  const { applications, reviewApplication } = useLeave();
  const { employees, teams } = useWorkforce();
  const { getVisibleAnnouncements } = useAnnouncements();
  const { getTotalUnreadCount } = useMessages();
  const myEmp = employees.find((e) => e.id === user?.id);
  const relevantAnnouncements = getVisibleAnnouncements(
    user?.role ?? "manager",
    myEmp
  );
  const unreadTeamMessages = getTotalUnreadCount(
    user?.id ?? "mgr-021",
    user?.role ?? "manager"
  );
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>(
    {}
  );

  // Scoped dynamically to active direct reports in WorkforceProvider
  const directReports = useMemo(
    () =>
      employees.filter(
        (e) => e.status === "active" && e.managerId === user?.id
      ),
    [employees, user?.id]
  );

  const managedTeam = useMemo(
    () => teams.find((t) => t.managerId === user?.id),
    [teams, user?.id]
  );

  const presentToday = directReports.filter(
    (m) => m.todayStatus === "present" || m.todayStatus === "late"
  ).length;
  const lateArrivals = directReports.filter(
    (m) => m.todayStatus === "late"
  ).length;
  const incompleteToday = directReports.filter(
    (m) => m.todayStatus === "incomplete"
  ).length;
  const absentOrLeave = directReports.filter(
    (m) => m.todayStatus === "absent" || m.todayStatus === "on_leave"
  ).length;

  const directIds = new Set(directReports.map((d) => d.id));
  const pendingLeaveApps = applications.filter(
    (a) =>
      (a.status === "pending" || a.status === "info_requested") &&
      directIds.has(a.employeeId)
  );
  const pendingLeaves = pendingLeaveApps.length;
  const pendingCorrections = corrections.filter(
    (c) => c.status === "pending" && (directIds.size === 0 || directIds.has(c.employeeId))
  );

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] sm:text-[13px] font-medium text-[var(--bronze)]">
            {formatCurrentDate()}
          </p>
          <h2 className="mt-1 text-[22px] sm:text-[26px] font-bold tracking-tight leading-tight text-[var(--foreground)]">
            Team Operations · {managedTeam?.name ?? user?.team}
          </h2>
          <p className="mt-1 text-[13px] text-[var(--bronze)]">
            {directReports.length} active direct reports · Scoped to{" "}
            {user?.name}
          </p>
        </div>

        <Link
          href="/dashboard/team"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start sm:self-auto rounded-xl bg-[#641E26] px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-[#9B4546]/50 transition-colors hover:bg-[#81343A]"
        >
          Team Attendance ({unreadTeamMessages} unread msgs · {relevantAnnouncements.length} announcements)
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* 4 Balanced KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Present Today"
          value={presentToday}
          note={`Of ${directReports.length} direct reports`}
          icon={<UserCheck className="h-4 w-4" />}
          tone="success"
        />
        <KpiCard
          label="Late Arrivals"
          value={lateArrivals}
          note="Checked in after 09:30"
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
        <KpiCard
          label="Incomplete / Absent"
          value={incompleteToday + absentOrLeave}
          note={`${incompleteToday} incomplete · ${absentOrLeave} absent/leave`}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="danger"
        />
        <KpiCard
          label="Pending Corrections"
          value={pendingCorrections.length}
          note={`${pendingLeaves} leave requests pending`}
          icon={<CalendarClock className="h-4 w-4" />}
          tone="info"
        />
      </div>

      {/* Team Attendance & Pending Corrections */}
      <div className="space-y-3">
        <SectionHeading title="Team Attendance & Approvals" />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Card className="xl:col-span-2 overflow-hidden">
            <CardHeader
              title="Team Attendance Overview"
              subtitle="Reflects active direct reports & reporting hierarchy"
              action={
                <Link
                  href="/dashboard/team"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--foreground)] hover:text-[#9B4546]"
                >
                  Full details
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[#1C1818] text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Mode</th>
                    <th className="px-4 py-2.5">Check-In</th>
                    <th className="px-4 py-2.5">Hours</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]/70 text-[13px]">
                  {directReports.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-[var(--bronze)]"
                      >
                        No active direct reports assigned.
                      </td>
                    </tr>
                  ) : (
                    directReports.map((member) => (
                      <tr key={member.id} className="hover:bg-[#1C1818]/60">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Avatar initials={member.avatarInitials} size="sm" />
                            <div>
                              <p className="font-semibold text-[var(--foreground)]">
                                {member.fullName}
                              </p>
                              <p className="text-[11px] text-[var(--bronze)]">
                                {member.designation}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-[var(--bronze)]">
                          {member.workMode}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-[var(--foreground)] tabular-nums">
                          {member.checkInTime ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap font-medium text-[var(--foreground)] tabular-nums">
                          {member.hoursLogged}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-right">
                          <StatusBadge status={member.todayStatus} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Right Column: Pending Corrections + Leave Requests */}
          <div className="space-y-5">
            <Card variant="obsidian" className="overflow-hidden">
              <CardHeader
                title="Pending Corrections"
                subtitle="Pending attendance reviews"
              />
              <div className="divide-y divide-[var(--border)]/70">
                {pendingCorrections.length === 0 ? (
                  <p className="px-5 py-6 text-center text-[12px] text-[var(--bronze)]">
                    All correction requests reviewed.
                  </p>
                ) : (
                  pendingCorrections.map((cor) => (
                    <div key={cor.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[var(--foreground)]">
                          {cor.employeeName}
                        </p>
                        <span className="rounded bg-amber-950/80 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          {cor.correctionType}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--bronze)]">
                        {cor.dateLabel} · Original: {cor.originalSummary}
                      </p>
                      <p className="text-[12px] font-medium text-[var(--foreground)]">
                        Requested: {cor.requestedChange}
                      </p>
                      <input
                        type="text"
                        value={decisionNotes[cor.id] ?? ""}
                        onChange={(e) =>
                          setDecisionNotes((prev) => ({
                            ...prev,
                            [cor.id]: e.target.value,
                          }))
                        }
                        placeholder="Decision note..."
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-[12px] text-[var(--foreground)] placeholder:text-[var(--bronze)]/60 focus:border-[#9B4546] focus:outline-none"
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
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-emerald-600"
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
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[#332A2A]"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader
                title="Leave Requests"
                subtitle="Quick team decisions"
                action={
                  <Link
                    href="/dashboard/leave-approvals"
                    className="text-[12px] font-medium text-[var(--foreground)] hover:text-[#9B4546]"
                  >
                    Queue
                  </Link>
                }
              />
              <div className="divide-y divide-[var(--border)]/70">
                {pendingLeaveApps.length === 0 ? (
                  <p className="px-5 py-6 text-center text-[12px] text-[var(--bronze)]">
                    No pending team leave requests.
                  </p>
                ) : (
                  pendingLeaveApps.slice(0, 2).map((req) => (
                    <div key={req.id} className="p-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar initials={req.employeeInitials} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--foreground)] truncate">
                            {req.employeeName}
                          </p>
                          <p className="text-[12px] text-[var(--bronze)] truncate">
                            {req.leaveCode} · {req.days}d ({req.startDate})
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            reviewApplication(
                              req.id,
                              "approved",
                              user?.name ?? "Manager",
                              ""
                            )
                          }
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#641E26] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#81343A]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            reviewApplication(
                              req.id,
                              "rejected",
                              user?.name ?? "Manager",
                              ""
                            )
                          }
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[#1C1818] px-3 py-1.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)]"
                        >
                          <X className="h-3.5 w-3.5" />
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
