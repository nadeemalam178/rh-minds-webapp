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
import {
  formatTimeDisplay,
  getDateKey,
} from "@/components/providers/attendance-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  Department,
  DirectoryEmployee,
  EmploymentStatus,
  Team,
  UserRole,
} from "@/types";

const STORAGE_KEY = "rhminds_workforce_v3";

interface WorkforceSnapshot {
  employees: DirectoryEmployee[];
  departments: Department[];
  teams: Team[];
}

interface WorkforceContextValue {
  employees: DirectoryEmployee[];
  departments: Department[];
  teams: Team[];
  addEmployee: (input: {
    employeeCode: string;
    fullName: string;
    email: string;
    phone: string;
    departmentId: string;
    teamId: string | null;
    designation: string;
    managerId: string | null;
    joiningDate: string;
    location: string;
    role: UserRole;
    initialPassword?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateEmployee: (
    id: string,
    patch: Partial<
      Pick<
        DirectoryEmployee,
        | "employeeCode"
        | "fullName"
        | "email"
        | "phone"
        | "departmentId"
        | "teamId"
        | "designation"
        | "managerId"
        | "joiningDate"
        | "location"
        | "role"
      >
    >
  ) => void;
  setEmployeeStatus: (id: string, status: EmploymentStatus) => void;
  assignEmployeeManager: (employeeId: string, managerId: string | null) => void;
  createDepartment: (input: {
    name: string;
    headId: string | null;
    description: string;
  }) => void;
  updateDepartment: (
    id: string,
    patch: Partial<Pick<Department, "name" | "headId" | "description" | "isActive">>
  ) => void;
  createTeam: (input: {
    name: string;
    departmentId: string;
    managerId: string | null;
    description: string;
  }) => void;
  updateTeam: (
    id: string,
    patch: Partial<Pick<Team, "name" | "departmentId" | "managerId" | "description">>
  ) => void;
  addMemberToTeam: (teamId: string, employeeId: string) => { ok: boolean; error?: string };
  removeMemberFromTeam: (teamId: string, employeeId: string) => void;
}

const WorkforceContext = createContext<WorkforceContextValue | undefined>(
  undefined
);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function dbRoleToUiRole(roleCode: string): UserRole {
  if (roleCode === "owner_admin") return "owner_admin";
  if (roleCode === "manager") return "manager";
  return "employee";
}

function uiRoleToDbRole(role: UserRole): "owner_admin" | "manager" | "employee" {
  if (role === "owner_admin") return "owner_admin";
  if (role === "manager") return "manager";
  return "employee";
}

export function WorkforceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isDemo, organizationId } = useAuth();
  const [employees, setEmployees] = useState<DirectoryEmployee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadFromSupabase = useCallback(async () => {
    if (isDemo || !organizationId) return;
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const todayKey = getDateKey();
      const [deptRes, teamRes, tmRes, memRes, todayAttRes] = await Promise.all([
        supabase
          .from("departments")
          .select("id, name, description, is_active")
          .eq("organization_id", organizationId)
          .order("name"),
        supabase
          .from("teams")
          .select("id, name, department_id, description, is_active")
          .eq("organization_id", organizationId)
          .order("name"),
        supabase
          .from("team_members")
          .select("team_id, membership_id")
          .eq("organization_id", organizationId),
        supabase
          .from("organization_memberships")
          .select(
            "id, user_id, role_code, employee_code, designation, department_id, team_id, manager_membership_id, status, joining_date, profiles!organization_memberships_user_id_fkey(full_name, email, phone)"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false }),
        supabase
          .from("attendance_records")
          .select("membership_id, check_in_at, check_out_at, elapsed_minutes, status, is_late, work_mode")
          .eq("organization_id", organizationId)
          .eq("date_key", todayKey),
      ]);

      if (deptRes.data) {
        setDepartments(
          deptRes.data.map((d) => ({
            id: d.id,
            name: d.name,
            headId: null,
            description: d.description ?? "",
            isActive: d.is_active,
          }))
        );
      }

      const membersByTeam = new Map<string, string[]>();
      for (const row of tmRes.data ?? []) {
        const list = membersByTeam.get(row.team_id) ?? [];
        list.push(row.membership_id);
        membersByTeam.set(row.team_id, list);
      }

      if (teamRes.data) {
        setTeams(
          teamRes.data.map((t) => ({
            id: t.id,
            name: t.name,
            departmentId: t.department_id ?? "",
            managerId: null,
            memberIds: membersByTeam.get(t.id) ?? [],
            description: t.description ?? "",
          }))
        );
      }

      const todayByMembership = new Map<
        string,
        {
          check_in_at: string | null;
          check_out_at: string | null;
          elapsed_minutes: number | null;
          status: string;
          is_late: boolean | null;
          work_mode: string | null;
        }
      >();
      for (const att of todayAttRes.data ?? []) {
        todayByMembership.set(att.membership_id, att);
      }

      if (memRes.data) {
        setEmployees(
          memRes.data.map((m) => {
            const profRaw = m.profiles as unknown;
            const prof = (Array.isArray(profRaw) ? profRaw[0] : profRaw) as
              | { full_name?: string; email?: string; phone?: string | null }
              | null
              | undefined;
            const fullName = prof?.full_name || m.employee_code || "Team Member";
            const status: EmploymentStatus =
              m.status === "active" ? "active" : "inactive";
            const todayAtt = todayByMembership.get(m.id);
            const mins = Number(todayAtt?.elapsed_minutes ?? 0);
            const hrs = Math.floor(mins / 60);
            const remMins = mins % 60;
            const todayStatus: DirectoryEmployee["todayStatus"] = !todayAtt
              ? "absent"
              : todayAtt.is_late || todayAtt.status === "late"
                ? "late"
                : todayAtt.status === "incomplete"
                  ? "incomplete"
                  : todayAtt.status === "on_leave"
                    ? "on_leave"
                    : "present";
            return {
              id: m.id,
              employeeCode: m.employee_code,
              fullName,
              email: prof?.email || "",
              phone: prof?.phone || "",
              departmentId: m.department_id ?? "",
              teamId: m.team_id ?? null,
              designation: m.designation,
              managerId: m.manager_membership_id ?? null,
              joiningDate: m.joining_date,
              status,
              avatarInitials: getInitials(fullName),
              location: "Workspace",
              role: dbRoleToUiRole(m.role_code),
              todayStatus,
              checkInTime: todayAtt?.check_in_at
                ? formatTimeDisplay(new Date(todayAtt.check_in_at))
                : "--",
              workMode:
                todayAtt?.work_mode === "Remote" ? "Remote" : "Office",
              hoursLogged: `${hrs}h ${String(remMins).padStart(2, "0")}m`,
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
        setEmployees([]);
        setDepartments([]);
        setTeams([]);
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
          const parsed = JSON.parse(raw) as WorkforceSnapshot;
          if (parsed.employees?.length) setEmployees(parsed.employees);
          if (parsed.departments?.length) setDepartments(parsed.departments);
          if (parsed.teams?.length) setTeams(parsed.teams);
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
  }, [isDemo, organizationId, loadFromSupabase]);

  useEffect(() => {
    if (!hydrated || !isDemo) return;
    try {
      const payload: WorkforceSnapshot = { employees, departments, teams };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [employees, departments, teams, hydrated, isDemo]);

  const addEmployee = useCallback<WorkforceContextValue["addEmployee"]>(
    async (input) => {
      const codeExists = employees.some(
        (e) =>
          e.employeeCode.toLowerCase() ===
          input.employeeCode.trim().toLowerCase()
      );
      if (codeExists) {
        return { ok: false, error: "Employee code already exists." };
      }

      if (!isDemo && organizationId) {
        const res = await fetch("/api/workforce/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeCode: input.employeeCode.trim(),
            fullName: input.fullName.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            departmentId: input.departmentId || null,
            teamId: input.teamId || null,
            designation: input.designation.trim(),
            managerMembershipId: input.managerId || null,
            joiningDate: input.joiningDate,
            role: uiRoleToDbRole(input.role),
            initialPassword: input.initialPassword?.trim() || undefined,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          id?: string;
        };
        if (!res.ok) {
          return {
            ok: false,
            error: payload.error ?? "Unable to add employee.",
          };
        }
        await loadFromSupabase();
        return { ok: true };
      }

      const id = `emp-${Date.now()}`;
      const newEmp: DirectoryEmployee = {
        id,
        employeeCode: input.employeeCode.trim(),
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        departmentId: input.departmentId,
        teamId: input.teamId,
        designation: input.designation.trim(),
        managerId: input.managerId,
        joiningDate: input.joiningDate,
        status: "active",
        avatarInitials: getInitials(input.fullName),
        location: input.location.trim() || "Workspace",
        role: input.role,
        todayStatus: "absent",
        checkInTime: "--",
        workMode: "Office",
        hoursLogged: "0h 00m",
      };

      setEmployees((prev) => [newEmp, ...prev]);
      return { ok: true };
    },
    [employees, isDemo, organizationId, loadFromSupabase]
  );

  const updateEmployee = useCallback<WorkforceContextValue["updateEmployee"]>(
    (id, patch) => {
      setEmployees((prev) =>
        prev.map((emp) => {
          if (emp.id !== id) return emp;
          const updatedName = patch.fullName ?? emp.fullName;
          return {
            ...emp,
            ...patch,
            avatarInitials: getInitials(updatedName),
          };
        })
      );

      if (patch.teamId !== undefined) {
        setTeams((prev) =>
          prev.map((t) => {
            const without = t.memberIds.filter((m) => m !== id);
            if (t.id === patch.teamId) {
              return { ...t, memberIds: [...without, id] };
            }
            return { ...t, memberIds: without };
          })
        );
      }

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbPatch: Record<string, unknown> = {};
        if (patch.employeeCode !== undefined) dbPatch.employee_code = patch.employeeCode;
        if (patch.designation !== undefined) dbPatch.designation = patch.designation;
        if (patch.departmentId !== undefined) dbPatch.department_id = patch.departmentId || null;
        if (patch.teamId !== undefined) dbPatch.team_id = patch.teamId || null;
        if (patch.managerId !== undefined) dbPatch.manager_membership_id = patch.managerId || null;
        if (patch.joiningDate !== undefined) dbPatch.joining_date = patch.joiningDate;
        if (patch.role !== undefined) dbPatch.role_code = uiRoleToDbRole(patch.role);

        if (Object.keys(dbPatch).length > 0) {
          void supabase
            .from("organization_memberships")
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

  const setEmployeeStatus = useCallback(
    (id: string, status: EmploymentStatus) => {
      setEmployees((prev) =>
        prev.map((emp) => (emp.id === id ? { ...emp, status } : emp))
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbStatus = status === "active" ? "active" : "deactivated";
        void supabase
          .from("organization_memberships")
          .update({ status: dbStatus })
          .eq("id", id)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const assignEmployeeManager = useCallback(
    (employeeId: string, managerId: string | null) => {
      if (employeeId === managerId) return;
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employeeId ? { ...emp, managerId } : emp
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("organization_memberships")
          .update({ manager_membership_id: managerId })
          .eq("id", employeeId)
          .eq("organization_id", organizationId)
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const createDepartment = useCallback<
    WorkforceContextValue["createDepartment"]
  >(
    (input) => {
      const newDept: Department = {
        id: `dep-${Date.now()}`,
        name: input.name.trim(),
        headId: input.headId,
        description: input.description.trim(),
        isActive: true,
      };
      setDepartments((prev) => [...prev, newDept]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("departments")
          .insert({
            organization_id: organizationId,
            name: input.name.trim(),
            description: input.description.trim(),
            is_active: true,
          })
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const updateDepartment = useCallback<
    WorkforceContextValue["updateDepartment"]
  >(
    (id, patch) => {
      setDepartments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbPatch: Record<string, unknown> = {};
        if (patch.name !== undefined) dbPatch.name = patch.name;
        if (patch.description !== undefined) dbPatch.description = patch.description;
        if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
        if (Object.keys(dbPatch).length > 0) {
          void supabase
            .from("departments")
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

  const createTeam = useCallback<WorkforceContextValue["createTeam"]>(
    (input) => {
      const newTeam: Team = {
        id: `team-${Date.now()}`,
        name: input.name.trim(),
        departmentId: input.departmentId,
        managerId: input.managerId,
        memberIds: [],
        description: input.description.trim(),
      };
      setTeams((prev) => [...prev, newTeam]);

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("teams")
          .insert({
            organization_id: organizationId,
            department_id: input.departmentId || null,
            name: input.name.trim(),
            description: input.description.trim(),
            is_active: true,
          })
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const updateTeam = useCallback<WorkforceContextValue["updateTeam"]>(
    (id, patch) => {
      setTeams((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        const dbPatch: Record<string, unknown> = {};
        if (patch.name !== undefined) dbPatch.name = patch.name;
        if (patch.departmentId !== undefined) dbPatch.department_id = patch.departmentId || null;
        if (patch.description !== undefined) dbPatch.description = patch.description;
        if (Object.keys(dbPatch).length > 0) {
          void supabase
            .from("teams")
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

  const addMemberToTeam = useCallback<WorkforceContextValue["addMemberToTeam"]>(
    (teamId, employeeId) => {
      const targetTeam = teams.find((t) => t.id === teamId);
      const targetEmp = employees.find((e) => e.id === employeeId);
      if (!targetTeam || !targetEmp) {
        return { ok: false, error: "Invalid team or employee." };
      }
      if (targetEmp.status !== "active") {
        return { ok: false, error: "Cannot assign an inactive employee." };
      }
      if (targetTeam.memberIds.includes(employeeId)) {
        return { ok: false, error: "Employee is already in this team." };
      }

      setTeams((prev) =>
        prev.map((t) => {
          const filtered = t.memberIds.filter((m) => m !== employeeId);
          return t.id === teamId
            ? { ...t, memberIds: [...filtered, employeeId] }
            : { ...t, memberIds: filtered };
        })
      );
      setEmployees((prev) =>
        prev.map((e) => (e.id === employeeId ? { ...e, teamId } : e))
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          void supabase
            .from("team_members")
            .delete()
            .eq("organization_id", organizationId)
            .eq("membership_id", employeeId)
            .then(() =>
              supabase.from("team_members").insert({
                organization_id: organizationId,
                team_id: teamId,
                membership_id: employeeId,
              })
            )
            .then(() =>
              supabase
                .from("organization_memberships")
                .update({ team_id: teamId })
                .eq("id", employeeId)
                .eq("organization_id", organizationId)
            )
            .then(() => {
              void loadFromSupabase();
            });
        }
      }

      return { ok: true };
    },
    [teams, employees, isDemo, organizationId, loadFromSupabase]
  );

  const removeMemberFromTeam = useCallback(
    (teamId: string, employeeId: string) => {
      setTeams((prev) =>
        prev.map((t) =>
          t.id === teamId
            ? { ...t, memberIds: t.memberIds.filter((m) => m !== employeeId) }
            : t
        )
      );
      setEmployees((prev) =>
        prev.map((e) =>
          e.id === employeeId && e.teamId === teamId ? { ...e, teamId: null } : e
        )
      );

      if (!isDemo && organizationId) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) return;
        void supabase
          .from("team_members")
          .delete()
          .eq("organization_id", organizationId)
          .eq("team_id", teamId)
          .eq("membership_id", employeeId)
          .then(() =>
            supabase
              .from("organization_memberships")
              .update({ team_id: null })
              .eq("id", employeeId)
              .eq("organization_id", organizationId)
          )
          .then(() => {
            void loadFromSupabase();
          });
      }
    },
    [isDemo, organizationId, loadFromSupabase]
  );

  const value = useMemo<WorkforceContextValue>(
    () => ({
      employees,
      departments,
      teams,
      addEmployee,
      updateEmployee,
      setEmployeeStatus,
      assignEmployeeManager,
      createDepartment,
      updateDepartment,
      createTeam,
      updateTeam,
      addMemberToTeam,
      removeMemberFromTeam,
    }),
    [
      employees,
      departments,
      teams,
      addEmployee,
      updateEmployee,
      setEmployeeStatus,
      assignEmployeeManager,
      createDepartment,
      updateDepartment,
      createTeam,
      updateTeam,
      addMemberToTeam,
      removeMemberFromTeam,
    ]
  );

  return (
    <WorkforceContext.Provider value={value}>
      {children}
    </WorkforceContext.Provider>
  );
}

export function useWorkforce(): WorkforceContextValue {
  const ctx = useContext(WorkforceContext);
  if (!ctx) {
    throw new Error("useWorkforce must be used within a WorkforceProvider");
  }
  return ctx;
}
