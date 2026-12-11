"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { INITIAL_LEAVE_POLICIES } from "@/lib/mock-data/leave";
import type {
  CompanyHoliday,
  HolidayCategory,
  LeaveAdjustment,
  LeaveApplication,
  LeaveAuditEntry,
  LeaveBalanceEntry,
  LeaveCategoryCode,
  LeavePolicy,
} from "@/types";

const STORAGE_KEY = "rhminds_leave_v4";

interface LeaveSnapshot {
  applications: LeaveApplication[];
  policies: LeavePolicy[];
  holidays: CompanyHoliday[];
  balances: Record<string, LeaveBalanceEntry[]>;
  adjustments: LeaveAdjustment[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function calculateLeaveDuration(
  startDate: string,
  endDate: string,
  dayMode: "full" | "half",
  holidays: CompanyHoliday[],
  policy?: LeavePolicy
): { valid: boolean; days: number; error?: string } {
  if (!startDate || !endDate) {
    return { valid: false, days: 0, error: "Select both start and end dates." };
  }
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { valid: false, days: 0, error: "Invalid date format." };
  }
  if (end < start) {
    return {
      valid: false,
      days: 0,
      error: "End date cannot be earlier than start date.",
    };
  }

  if (dayMode === "half") {
    if (startDate !== endDate) {
      return {
        valid: false,
        days: 0,
        error: "Half-day leave can only be applied for a single date.",
      };
    }
    if (policy && !policy.allowHalfDay) {
      return {
        valid: false,
        days: 0,
        error: `${policy.name} does not permit half-day applications.`,
      };
    }
  }

  const holidayKeys = new Set(
    holidays.filter((h) => h.isActive).map((h) => h.dateKey)
  );

  let workingDays = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const dayOfWeek = cursor.getDay();
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");
    const key = `${y}-${m}-${d}`;

    const isSunday = dayOfWeek === 0 && (policy?.excludeSundays ?? true);
    const isHoliday =
      holidayKeys.has(key) && (policy?.excludeHolidays ?? true);

    if (!isSunday && !isHoliday) {
      workingDays += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  if (workingDays === 0) {
    return {
      valid: false,
      days: 0,
      error: "Selected range only includes Sundays or configured holidays.",
    };
  }

  const finalDays = dayMode === "half" ? 0.5 : workingDays;
  return { valid: true, days: finalDays };
}

interface LeaveContextValue {
  applications: LeaveApplication[];
  policies: LeavePolicy[];
  holidays: CompanyHoliday[];
  adjustments: LeaveAdjustment[];
  getBalancesForEmployee: (employeeId: string) => LeaveBalanceEntry[];
  submitApplication: (input: {
    employeeId: string;
    employeeName: string;
    employeeInitials: string;
    departmentId: string;
    teamId: string | null;
    leaveCode: LeaveCategoryCode;
    startDate: string;
    endDate: string;
    dayMode: "full" | "half";
    reason: string;
    attachmentName?: string;
    attachmentPath?: string;
    contactDuringLeave?: string;
  }) => { ok: boolean; error?: string; application?: LeaveApplication };
  reviewApplication: (
    id: string,
    decision: "approved" | "rejected" | "info_requested",
    reviewerName: string,
    decisionNote: string
  ) => { ok: boolean; error?: string };
  cancelApprovedApplication: (
    id: string,
    actorName: string,
    reason: string
  ) => { ok: boolean; error?: string };
  adjustBalance: (input: {
    employeeId: string;
    employeeName: string;
    leaveCode: LeaveCategoryCode;
    delta: number;
    reason: string;
    createdBy: string;
  }) => void;
  addHoliday: (input: {
    name: string;
    dateKey: string;
    type: HolidayCategory;
    description: string;
    departmentId?: string;
  }) => void;
  updateHoliday: (
    id: string,
    patch: Partial<
      Pick<CompanyHoliday, "name" | "dateKey" | "type" | "description" | "isActive">
    >
  ) => void;
  updatePolicy: (
    code: LeaveCategoryCode,
    patch: Partial<
      Pick<
        LeavePolicy,
        "name" | "annualQuota" | "carryForwardMax" | "allowHalfDay" | "isActive"
      >
    >
  ) => void;
}

const LeaveContext = createContext<LeaveContextValue | undefined>(undefined);

function formatNowDisplay(): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());
}

function formatDateMeta(dateKey: string): { dateLabel: string; day: string } {
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { dateLabel: dateKey, day: "" };
  }
  return {
    dateLabel: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    }).format(d),
    day: new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(d),
  };
}

export function LeaveProvider({ children }: { children: React.ReactNode }) {
  const { isDemo, organizationId, membershipId, user } = useAuth();
  const [applications, setApplications] = useState<LeaveApplication[]>([]);
  const [policies, setPolicies] = useState<LeavePolicy[]>(
    INITIAL_LEAVE_POLICIES
  );
  const [holidays, setHolidays] = useState<CompanyHoliday[]>([]);
  const [balances, setBalances] = useState<Record<string, LeaveBalanceEntry[]>>(
    {}
  );
  const [adjustments, setAdjustments] = useState<LeaveAdjustment[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadFromSupabase = useCallback(async () => {
    if (isDemo || !organizationId) return;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const [polRes, holRes, balRes, appRes, adjRes] = await Promise.all([
        supabase
          .from("leave_policies")
          .select("*")
          .eq("organization_id", organizationId),
        supabase
          .from("company_holidays")
          .select("*")
          .eq("organization_id", organizationId)
          .order("date_key"),
        supabase
          .from("leave_balances")
          .select("*")
          .eq("organization_id", organizationId),
        supabase
          .from("leave_applications")
          .select(
            "*, member:organization_memberships!leave_applications_membership_id_fkey(id, department_id, team_id, employee_code, profiles!organization_memberships_user_id_fkey(full_name)), reviewer:organization_memberships!leave_applications_reviewed_by_membership_id_fkey(profiles!organization_memberships_user_id_fkey(full_name))"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false }),
        supabase
          .from("leave_adjustments")
          .select(
            "*, member:organization_memberships!leave_adjustments_membership_id_fkey(employee_code, profiles!organization_memberships_user_id_fkey(full_name)), creator:profiles!leave_adjustments_created_by_user_id_fkey(full_name)"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false }),
      ]);

      const loadedPolicies: LeavePolicy[] =
        polRes.data && polRes.data.length > 0
          ? polRes.data.map((p) => ({
              code: p.code as LeaveCategoryCode,
              name: p.name,
              annualQuota: Number(p.annual_quota),
              carryForwardMax: Number(p.carry_forward_max),
              allowHalfDay: Boolean(p.allow_half_day),
              excludeSundays: Boolean(p.exclude_sundays),
              excludeHolidays: Boolean(p.exclude_holidays),
              isPaid: Boolean(p.is_paid),
              isActive: Boolean(p.is_active),
            }))
          : INITIAL_LEAVE_POLICIES;

      setPolicies(loadedPolicies);

      if (holRes.data) {
        setHolidays(
          holRes.data.map((h) => {
            const meta = formatDateMeta(h.date_key);
            return {
              id: h.id,
              name: h.name,
              dateKey: h.date_key,
              dateLabel: meta.dateLabel,
              day: meta.day,
              type: h.type as HolidayCategory,
              description: h.description ?? "",
              departmentId: h.department_id ?? undefined,
              isActive: Boolean(h.is_active),
            };
          })
        );
      }

      if (balRes.data) {
        const grouped: Record<string, LeaveBalanceEntry[]> = {};
        for (const row of balRes.data) {
          const list = grouped[row.membership_id] ?? [];
          list.push({
            code: row.leave_code as LeaveCategoryCode,
            total: Number(row.total_days),
            used: Number(row.used_days),
          });
          grouped[row.membership_id] = list;
        }
        setBalances(grouped);
      }

      if (appRes.data) {
        setApplications(
          appRes.data.map((a) => {
            const memberRaw = a.member as unknown;
            const member = (
              Array.isArray(memberRaw) ? memberRaw[0] : memberRaw
            ) as
              | {
                  department_id?: string | null;
                  team_id?: string | null;
                  employee_code?: string;
                  profiles?: { full_name?: string } | { full_name?: string }[];
                }
              | null
              | undefined;
            const profRaw = member?.profiles;
            const prof = (Array.isArray(profRaw) ? profRaw[0] : profRaw) as
              | { full_name?: string }
              | undefined;
            const empName =
              prof?.full_name || member?.employee_code || "Employee";

            const reviewerRaw = a.reviewer as unknown;
            const reviewer = (
              Array.isArray(reviewerRaw) ? reviewerRaw[0] : reviewerRaw
            ) as
              | { profiles?: { full_name?: string } | { full_name?: string }[] }
              | null
              | undefined;
            const revProfRaw = reviewer?.profiles;
            const revProf = (
              Array.isArray(revProfRaw) ? revProfRaw[0] : revProfRaw
            ) as { full_name?: string } | undefined;

            const pol = loadedPolicies.find((p) => p.code === a.leave_code);

            return {
              id: a.id,
              employeeId: a.membership_id,
              employeeName: empName,
              employeeInitials: getInitials(empName),
              departmentId: member?.department_id ?? "",
              teamId: member?.team_id ?? null,
              leaveCode: a.leave_code as LeaveCategoryCode,
              leaveName: pol?.name ?? a.leave_code,
              startDate: a.start_date,
              endDate: a.end_date,
              dayMode: a.day_mode as "full" | "half",
              days: Number(a.days),
              reason: a.reason,
              attachmentName: a.attachment_name ?? undefined,
              contactDuringLeave: a.contact_during_leave ?? undefined,
              status: a.status as LeaveApplication["status"],
              submittedAt: formatDateMeta(String(a.created_at).slice(0, 10))
                .dateLabel,
              reviewedBy: revProf?.full_name,
              reviewedAt: a.reviewed_at
                ? formatDateMeta(String(a.reviewed_at).slice(0, 10)).dateLabel
                : undefined,
              decisionNote: a.decision_note ?? undefined,
              auditTrail: Array.isArray(a.audit_trail)
                ? (a.audit_trail as LeaveAuditEntry[])
                : [],
            };
          })
        );
      }

      if (adjRes.data) {
        setAdjustments(
          adjRes.data.map((adj) => {
            const memberRaw = adj.member as unknown;
            const member = (
              Array.isArray(memberRaw) ? memberRaw[0] : memberRaw
            ) as
              | {
                  employee_code?: string;
                  profiles?: { full_name?: string } | { full_name?: string }[];
                }
              | null
              | undefined;
            const profRaw = member?.profiles;
            const prof = (Array.isArray(profRaw) ? profRaw[0] : profRaw) as
              | { full_name?: string }
              | undefined;
            const creatorRaw = adj.creator as unknown;
            const creator = (
              Array.isArray(creatorRaw) ? creatorRaw[0] : creatorRaw
            ) as { full_name?: string } | null | undefined;

            return {
              id: adj.id,
              employeeId: adj.membership_id,
              employeeName:
                prof?.full_name || member?.employee_code || "Employee",
              leaveCode: adj.leave_code as LeaveCategoryCode,
              delta: Number(adj.delta),
              reason: adj.reason,
              createdBy: creator?.full_name ?? "Administrator",
              createdAt: formatDateMeta(String(adj.created_at).slice(0, 10))
                .dateLabel,
            };
          })
        );
      }
    } catch {
      // Keep current state on network failure
    }
  }, [isDemo, organizationId]);

  useEffect(() => {
    if (!isDemo) {
      queueMicrotask(() => {
        setApplications([]);
        setHolidays([]);
        setBalances({});
        setAdjustments([]);
        if (organizationId) {
          void loadFromSupabase().finally(() => setHydrated(true));
        } else {
          setHydrated(true);
        }
      });
      return;
    }

    queueMicrotask(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as LeaveSnapshot;
          if (parsed.applications) setApplications(parsed.applications);
          if (parsed.policies) setPolicies(parsed.policies);
          if (parsed.holidays) setHolidays(parsed.holidays);
          if (parsed.balances) setBalances(parsed.balances);
          if (parsed.adjustments) setAdjustments(parsed.adjustments);
        }
      } catch {
        // Ignore
      } finally {
        setHydrated(true);
      }
    });
  }, [isDemo, organizationId, loadFromSupabase]);

  useEffect(() => {
    if (!hydrated || !isDemo) return;
    try {
      const payload: LeaveSnapshot = {
        applications,
        policies,
        holidays,
        balances,
        adjustments,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore
    }
  }, [applications, policies, holidays, balances, adjustments, hydrated, isDemo]);

  const getBalancesForEmployee = useCallback(
    (employeeId: string): LeaveBalanceEntry[] => {
      const existing = balances[employeeId];
      const empAdj = adjustments.filter((a) => a.employeeId === employeeId);
      return policies.map((p) => {
        const found = existing?.find((b) => b.code === p.code);
        const adjSum = empAdj
          .filter((a) => a.leaveCode === p.code)
          .reduce((sum, a) => sum + a.delta, 0);
        return {
          code: p.code,
          total: Math.max(0, p.annualQuota + adjSum),
          used: found?.used ?? 0,
        };
      });
    },
    [balances, policies, adjustments]
  );

  const submitApplication = useCallback<LeaveContextValue["submitApplication"]>(
    (input) => {
      const policy = policies.find((p) => p.code === input.leaveCode);
      if (!policy || !policy.isActive) {
        return { ok: false, error: "Selected leave category is inactive." };
      }

      const calc = calculateLeaveDuration(
        input.startDate,
        input.endDate,
        input.dayMode,
        holidays,
        policy
      );
      if (!calc.valid) {
        return { ok: false, error: calc.error };
      }

      const overlaps = applications.some(
        (app) =>
          app.employeeId === input.employeeId &&
          (app.status === "pending" ||
            app.status === "approved" ||
            app.status === "info_requested") &&
          !(input.endDate < app.startDate || input.startDate > app.endDate)
      );
      if (overlaps) {
        return {
          ok: false,
          error:
            "You already have a pending or approved leave overlapping these dates.",
        };
      }

      const empBalances = getBalancesForEmployee(input.employeeId);
      const catBal = empBalances.find((b) => b.code === input.leaveCode);
      const available = catBal ? catBal.total - catBal.used : 0;
      if (calc.days > available) {
        return {
          ok: false,
          error: `Insufficient ${policy.name} balance (${available}d available, ${calc.days}d requested).`,
        };
      }

      const nowStr = formatNowDisplay();
      const appCode = `LV-2026-${Math.floor(1100 + Math.random() * 8800)}`;
      const auditTrail: LeaveAuditEntry[] = [
        { action: "Submitted", by: input.employeeName, at: nowStr },
      ];
      const newApp: LeaveApplication = {
        id: appCode,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        employeeInitials: input.employeeInitials,
        departmentId: input.departmentId,
        teamId: input.teamId,
        leaveCode: input.leaveCode,
        leaveName: policy.name,
        startDate: input.startDate,
        endDate: input.endDate,
        dayMode: input.dayMode,
        days: calc.days,
        reason: input.reason.trim(),
        attachmentName: input.attachmentName,
        contactDuringLeave: input.contactDuringLeave?.trim() || undefined,
        status: "pending",
        submittedAt: nowStr,
        auditTrail,
      };

      setApplications((prev) => [newApp, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("leave_applications")
            .insert({
              application_code: appCode,
              organization_id: organizationId,
              membership_id: input.employeeId,
              leave_code: input.leaveCode,
              start_date: input.startDate,
              end_date: input.endDate,
              day_mode: input.dayMode,
              days: calc.days,
              reason: input.reason.trim(),
              attachment_name: input.attachmentName ?? null,
              attachment_path: input.attachmentPath ?? null,
              contact_during_leave: input.contactDuringLeave?.trim() || null,
              status: "pending",
              audit_trail: auditTrail,
            })
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true, application: newApp };
    },
    [
      applications,
      policies,
      holidays,
      getBalancesForEmployee,
      isDemo,
      organizationId,
      loadFromSupabase,
    ]
  );

  const reviewApplication = useCallback<LeaveContextValue["reviewApplication"]>(
    (id, decision, reviewerName, decisionNote) => {
      const target = applications.find((a) => a.id === id);
      if (!target) {
        return { ok: false, error: "Leave application not found." };
      }
      if (
        target.status === "approved" ||
        target.status === "rejected" ||
        target.status === "cancelled"
      ) {
        return {
          ok: false,
          error: "Decision already finalized for this application.",
        };
      }

      const nowStr = formatNowDisplay();
      const actionLabel =
        decision === "approved"
          ? "Approved"
          : decision === "rejected"
            ? "Rejected"
            : "Requested More Info";

      const nextAuditTrail: LeaveAuditEntry[] = [
        ...target.auditTrail,
        {
          action: actionLabel,
          by: reviewerName,
          at: nowStr,
          note: decisionNote.trim() || undefined,
        },
      ];

      setApplications((prev) =>
        prev.map((app) =>
          app.id === id
            ? {
                ...app,
                status: decision,
                reviewedBy: reviewerName,
                reviewedAt: nowStr,
                decisionNote: decisionNote.trim() || undefined,
                auditTrail: nextAuditTrail,
              }
            : app
        )
      );

      let nextUsedDays = 0;
      let nextTotalDays = 0;

      if (decision === "approved") {
        const current = getBalancesForEmployee(target.employeeId);
        const cat = current.find((entry) => entry.code === target.leaveCode);
        nextUsedDays = (cat?.used ?? 0) + target.days;
        nextTotalDays = cat?.total ?? 0;

        setBalances((prev) => {
          const updated = current.map((entry) =>
            entry.code === target.leaveCode
              ? { ...entry, used: entry.used + target.days }
              : entry
          );
          return { ...prev, [target.employeeId]: updated };
        });
      }

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("leave_applications")
            .update({
              status: decision,
              reviewed_by_membership_id: membershipId ?? null,
              reviewed_at: new Date().toISOString(),
              decision_note: decisionNote.trim() || null,
              audit_trail: nextAuditTrail,
            })
            .eq("id", id)
            .eq("organization_id", organizationId)
            .then(async () => {
              if (decision === "approved") {
                await supabase.from("leave_balances").upsert(
                  {
                    organization_id: organizationId,
                    membership_id: target.employeeId,
                    leave_code: target.leaveCode,
                    total_days: nextTotalDays,
                    used_days: nextUsedDays,
                  },
                  { onConflict: "membership_id,leave_code" }
                );
              }
              void loadFromSupabase();
            });
        }
      }

      return { ok: true };
    },
    [
      applications,
      getBalancesForEmployee,
      isDemo,
      organizationId,
      membershipId,
      loadFromSupabase,
    ]
  );

  const cancelApprovedApplication = useCallback<
    LeaveContextValue["cancelApprovedApplication"]
  >(
    (id, actorName, reason) => {
      const target = applications.find((a) => a.id === id);
      if (!target || target.status !== "approved") {
        return { ok: false, error: "Only approved leave can be cancelled." };
      }

      const nowStr = formatNowDisplay();
      const nextAuditTrail: LeaveAuditEntry[] = [
        ...target.auditTrail,
        {
          action: "Cancelled (Balance Restored)",
          by: actorName,
          at: nowStr,
          note: reason.trim() || "Approved leave cancelled.",
        },
      ];

      setApplications((prev) =>
        prev.map((app) =>
          app.id === id
            ? {
                ...app,
                status: "cancelled",
                auditTrail: nextAuditTrail,
              }
            : app
        )
      );

      const restoreReason = `Restored ${target.days}d from cancelled leave ${target.id}`;
      const adj: LeaveAdjustment = {
        id: `adj-${Date.now()}`,
        employeeId: target.employeeId,
        employeeName: target.employeeName,
        leaveCode: target.leaveCode,
        delta: target.days,
        reason: restoreReason,
        createdBy: actorName,
        createdAt: nowStr,
      };
      setAdjustments((prev) => [adj, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("leave_applications")
            .update({
              status: "cancelled",
              audit_trail: nextAuditTrail,
            })
            .eq("id", id)
            .eq("organization_id", organizationId)
            .then(() =>
              supabase.from("leave_adjustments").insert({
                organization_id: organizationId,
                membership_id: target.employeeId,
                leave_code: target.leaveCode,
                delta: target.days,
                reason: restoreReason,
                created_by_user_id: user?.id ?? null,
              })
            )
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true };
    },
    [applications, isDemo, organizationId, user, loadFromSupabase]
  );

  const adjustBalance = useCallback<LeaveContextValue["adjustBalance"]>(
    (input) => {
      const adj: LeaveAdjustment = {
        id: `adj-${Date.now()}`,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        leaveCode: input.leaveCode,
        delta: input.delta,
        reason: input.reason.trim(),
        createdBy: input.createdBy,
        createdAt: formatNowDisplay(),
      };
      setAdjustments((prev) => [adj, ...prev]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("leave_adjustments")
          .insert({
            organization_id: organizationId,
            membership_id: input.employeeId,
            leave_code: input.leaveCode,
            delta: input.delta,
            reason: input.reason.trim(),
            created_by_user_id: user?.id ?? null,
          })
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, user, loadFromSupabase]
  );

  const addHoliday = useCallback<LeaveContextValue["addHoliday"]>(
    (input) => {
      const meta = formatDateMeta(input.dateKey);
      const newHol: CompanyHoliday = {
        id: `hol-${input.dateKey}-${Date.now()}`,
        name: input.name.trim(),
        dateKey: input.dateKey,
        dateLabel: meta.dateLabel,
        day: meta.day,
        type: input.type,
        description: input.description.trim(),
        departmentId: input.departmentId,
        isActive: true,
      };
      setHolidays((prev) =>
        [...prev, newHol].sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("company_holidays")
          .insert({
            organization_id: organizationId,
            name: input.name.trim(),
            date_key: input.dateKey,
            type: input.type,
            description: input.description.trim(),
            department_id: input.departmentId || null,
            is_active: true,
          })
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const updateHoliday = useCallback<LeaveContextValue["updateHoliday"]>(
    (id, patch) => {
      setHolidays((prev) =>
        prev.map((h) => {
          if (h.id !== id) return h;
          const nextDateKey = patch.dateKey ?? h.dateKey;
          const meta = formatDateMeta(nextDateKey);
          return {
            ...h,
            ...patch,
            dateLabel: meta.dateLabel,
            day: meta.day,
          };
        })
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbPatch: Record<string, unknown> = {};
        if (patch.name !== undefined) dbPatch.name = patch.name;
        if (patch.dateKey !== undefined) dbPatch.date_key = patch.dateKey;
        if (patch.type !== undefined) dbPatch.type = patch.type;
        if (patch.description !== undefined) dbPatch.description = patch.description;
        if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
        if (Object.keys(dbPatch).length > 0) {
          void supabase
            .from("company_holidays")
            .update(dbPatch)
            .eq("id", id)
            .eq("organization_id", organizationId)
            .then(() => {
              void loadFromSupabase();
            });
        }
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const updatePolicy = useCallback<LeaveContextValue["updatePolicy"]>(
    (code, patch) => {
      const existing = policies.find((p) => p.code === code);
      setPolicies((prev) =>
        prev.map((p) => (p.code === code ? { ...p, ...patch } : p))
      );

      if (!isDemo && organizationId && existing) {
        const merged = { ...existing, ...patch };
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("leave_policies")
          .upsert(
            {
              organization_id: organizationId,
              code,
              name: merged.name,
              annual_quota: merged.annualQuota,
              carry_forward_max: merged.carryForwardMax,
              allow_half_day: merged.allowHalfDay,
              exclude_sundays: merged.excludeSundays,
              exclude_holidays: merged.excludeHolidays,
              is_paid: merged.isPaid,
              is_active: merged.isActive,
            },
            { onConflict: "organization_id,code" }
          )
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [policies, isDemo, organizationId, loadFromSupabase]
  );

  const value = useMemo<LeaveContextValue>(
    () => ({
      applications,
      policies,
      holidays,
      adjustments,
      getBalancesForEmployee,
      submitApplication,
      reviewApplication,
      cancelApprovedApplication,
      adjustBalance,
      addHoliday,
      updateHoliday,
      updatePolicy,
    }),
    [
      applications,
      policies,
      holidays,
      adjustments,
      getBalancesForEmployee,
      submitApplication,
      reviewApplication,
      cancelApprovedApplication,
      adjustBalance,
      addHoliday,
      updateHoliday,
      updatePolicy,
    ]
  );

  return (
    <LeaveContext.Provider value={value}>{children}</LeaveContext.Provider>
  );
}

export function useLeave(): LeaveContextValue {
  const ctx = useContext(LeaveContext);
  if (!ctx) {
    throw new Error("useLeave must be used within a LeaveProvider");
  }
  return ctx;
}
