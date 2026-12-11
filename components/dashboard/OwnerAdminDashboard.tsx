"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarOff,
  CheckSquare,
  Clock,
  Settings,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useWorkforce } from "@/components/providers/workforce-provider";
import { useLeave } from "@/components/providers/leave-provider";
import {
  Card,
  CardHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { cn, formatCurrentDate, getGreeting } from "@/lib/utils";

export function OwnerAdminDashboard() {
  const { user } = useAuth();
  const { employees } = useWorkforce();
  const { applications } = useLeave();
  const pendingLeaves = applications.filter(
    (a) => a.status === "pending" || a.status === "info_requested"
  );

  const activeEmployees = employees.filter((e) => e.status === "active");
  const totalCount = activeEmployees.length;
  const presentCount = activeEmployees.filter(
    (e) => e.todayStatus === "present" || e.todayStatus === "late"
  ).length;
  const lateCount = activeEmployees.filter(
    (e) => e.todayStatus === "late"
  ).length;
  const absentCount = activeEmployees.filter(
    (e) => e.todayStatus === "absent"
  ).length;
  const leaveCount = activeEmployees.filter(
    (e) => e.todayStatus === "on_leave"
  ).length;

  const attendancePct =
    totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;
  const onTimeCount = Math.max(0, presentCount - lateCount);
  const onTimePct =
    presentCount > 0 ? Math.round((onTimeCount / presentCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-[var(--bronze)]">
            {getGreeting()},
          </p>
          <h2 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[var(--foreground)]">
            {user?.name ?? "Admin"}
          </h2>
        </div>
        <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--bronze)]">
          {formatCurrentDate()} · IST
        </span>
      </div>

      {/* Hero Summary Card */}
      <div className="rh-hero-gradient rounded-3xl p-6 sm:p-7 text-white shadow-[0_14px_34px_rgba(200,30,36,0.22)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-white/75">
              Today&apos;s Attendance Rate
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <p className="text-[38px] sm:text-[44px] font-extrabold leading-none tabular-nums">
                {attendancePct}%
              </p>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                {presentCount} / {totalCount} Checked In
              </span>
              {presentCount > 0 && (
                <span className="rounded-full bg-emerald-400/20 border border-emerald-300/30 px-2.5 py-1 text-xs font-semibold text-emerald-100">
                  {onTimePct}% On Time
                </span>
              )}
            </div>
          </div>

          <span className="text-[11px] font-bold tracking-widest uppercase text-white/75">
            RH MINDS · ADMIN
          </span>
        </div>

        {totalCount > 0 && (
          <div className="mt-5 space-y-1.5">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/15">
              {onTimeCount > 0 && (
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${(onTimeCount / totalCount) * 100}%` }}
                  title={`On Time: ${onTimeCount}`}
                />
              )}
              {lateCount > 0 && (
                <div
                  className="h-full bg-amber-300 transition-all duration-300"
                  style={{ width: `${(lateCount / totalCount) * 100}%` }}
                  title={`Late: ${lateCount}`}
                />
              )}
              {leaveCount > 0 && (
                <div
                  className="h-full bg-sky-300 transition-all duration-300"
                  style={{ width: `${(leaveCount / totalCount) * 100}%` }}
                  title={`On Leave: ${leaveCount}`}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/75">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                On Time ({onTimeCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-300" />
                Late ({lateCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-300" />
                On Leave ({leaveCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-white/30" />
                Absent ({absentCount})
              </span>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Present", val: presentCount, icon: UserCheck },
            { label: "Late (>09:30)", val: lateCount, icon: Clock },
            { label: "Absent", val: absentCount, icon: UserX },
            { label: "Pending Leave", val: pendingLeaves.length, icon: CalendarOff },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/10 backdrop-blur-xs px-3.5 py-3 border border-white/10"
              >
                <div className="flex items-center justify-between text-white/75 text-[11px]">
                  <span>{stat.label}</span>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <p className="mt-1 text-xl font-bold tabular-nums text-white">
                  {stat.val}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-4 gap-3">
        {[
          {
            label: "Employees",
            href: "/dashboard/employees",
            icon: Users,
            tone: "bg-[#E8F8EE] text-[#136C3E]",
          },
          {
            label: "Daily Log",
            href: "/dashboard/attendance",
            icon: Clock,
            tone: "bg-[#FEF4E6] text-[#9A5B13]",
          },
          {
            label: "Leave Queue",
            href: "/dashboard/leave-approvals",
            icon: CheckSquare,
            tone: "bg-[#FDECEE] text-[#C81E24]",
          },
          {
            label: "Shift Rules",
            href: "/dashboard/settings",
            icon: Settings,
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

      {/* Daily Attendance List & Pending Leave Queue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader
            title="Employee Attendance Today"
            subtitle="Live check-in & elapsed hours (IST)"
            action={
              <Link
                href="/dashboard/attendance"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C81E24] hover:underline"
              >
                See All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {activeEmployees.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-[var(--foreground)]">
                No employees added yet
              </p>
              <p className="mt-1 text-xs text-[var(--bronze)]">
                Add employees from the Employees page to track daily attendance.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {activeEmployees.slice(0, 8).map((emp) => {
                const badgeStyle =
                  emp.todayStatus === "present"
                    ? "bg-[#E8F8EE] text-[#136C3E]"
                    : emp.todayStatus === "late"
                      ? "bg-[#FEF4E6] text-[#9A5B13]"
                      : "bg-[#FDECEE] text-[#C81E24]";
                return (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--surface-inset)]/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-bold",
                          badgeStyle
                        )}
                      >
                        {emp.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--foreground)] truncate">
                          {emp.fullName}
                        </p>
                        <p className="text-xs text-[var(--bronze)] truncate">
                          {emp.employeeCode} · In: {emp.checkInTime}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-sm font-bold text-[var(--foreground)] tabular-nums">
                        {emp.hoursLogged}
                      </p>
                      <StatusBadge status={emp.todayStatus} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Pending Leave Queue"
            subtitle={`${pendingLeaves.length} awaiting review · ${leaveCount} on leave`}
            action={
              <Link
                href="/dashboard/leave-approvals"
                className="text-xs font-semibold text-[#C81E24] hover:underline"
              >
                Review
              </Link>
            }
          />
          {pendingLeaves.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--bronze)]">
              All leave requests are caught up.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {pendingLeaves.slice(0, 5).map((item) => (
                <div key={item.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[var(--foreground)] truncate">
                      {item.employeeName}
                    </p>
                    <span className="shrink-0 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-warning-fg)]">
                      {item.days}d {item.leaveCode}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--bronze)]">
                    {item.startDate} → {item.endDate}
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-[var(--bronze)]/80">
                    {item.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
