"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  UserX,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/auth-provider";
import { useWorkforce } from "@/components/providers/workforce-provider";
import { Avatar, Card, CardHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { DirectoryEmployee, UserRole } from "@/types";

export default function EmployeesPage() {
  const { user } = useAuth();
  const { employees, addEmployee, updateEmployee, setEmployeeStatus } =
    useWorkforce();

  const isAdmin = user?.role === "owner_admin";

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const [selectedEmp, setSelectedEmp] = useState<DirectoryEmployee | null>(
    null
  );
  const [formModal, setFormModal] = useState<null | {
    mode: "add" | "edit";
    emp?: DirectoryEmployee;
  }>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [fCode, setFCode] = useState("");
  const [fName, setFName] = useState("");
  const [fEmail, setFEmail] = useState("");
  const [fPhone, setFPhone] = useState("");
  const [fDesignation, setFDesignation] = useState("");
  const [fJoining, setFJoining] = useState("");
  const [fRole, setFRole] = useState<UserRole>("employee");
  const [fInitialPassword, setFInitialPassword] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesQuery =
        !q ||
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || emp.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [employees, query, statusFilter]);

  if (!isAdmin) {
    return (
      <AppShell title="Employees" breadcrumb="Access Restricted">
        <Card className="p-8 text-center max-w-md mx-auto mt-6">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#9B4546]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[var(--foreground)]">
            Admin Access Required
          </h2>
          <p className="mt-1 text-[13px] text-[var(--bronze)]">
            Employee management is restricted to organization Admins.
          </p>
        </Card>
      </AppShell>
    );
  }

  const openAddModal = () => {
    setFormError(null);
    setFCode(`RHM-${Math.floor(200 + Math.random() * 700)}`);
    setFName("");
    setFEmail("");
    setFPhone("");
    setFDesignation("Employee");
    setFJoining(new Date().toISOString().slice(0, 10));
    setFRole("employee");
    setFInitialPassword("");
    setFormModal({ mode: "add" });
  };

  const openEditModal = (emp: DirectoryEmployee) => {
    setFormError(null);
    setFCode(emp.employeeCode);
    setFName(emp.fullName);
    setFEmail(emp.email);
    setFPhone(emp.phone);
    setFDesignation(emp.designation);
    setFJoining(emp.joiningDate);
    setFRole(emp.role === "owner_admin" ? "owner_admin" : "employee");
    setFInitialPassword("");
    setFormModal({ mode: "edit", emp });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!fName.trim() || !fEmail.trim() || !fCode.trim()) {
      setFormError("Name, employee code, and email are required.");
      return;
    }
    if (
      formModal?.mode === "add" &&
      fInitialPassword.trim() &&
      fInitialPassword.trim().length < 8
    ) {
      setFormError("Initial password must be at least 8 characters.");
      return;
    }

    setSaving(true);
    try {
      if (formModal?.mode === "add") {
        const res = await addEmployee({
          employeeCode: fCode,
          fullName: fName,
          email: fEmail,
          phone: fPhone,
          departmentId: "",
          teamId: null,
          designation: fDesignation || "Employee",
          managerId: null,
          joiningDate: fJoining || new Date().toISOString().slice(0, 10),
          location: "Workspace",
          role: fRole === "owner_admin" ? "owner_admin" : "employee",
          initialPassword: fInitialPassword.trim() || undefined,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Unable to add employee.");
          return;
        }
        setFormModal(null);
      } else if (formModal?.mode === "edit" && formModal.emp) {
        updateEmployee(formModal.emp.id, {
          employeeCode: fCode,
          fullName: fName,
          email: fEmail,
          phone: fPhone,
          designation: fDesignation,
          joiningDate: fJoining,
          role: fRole === "owner_admin" ? "owner_admin" : "employee",
        });
        setFormModal(null);
        setSelectedEmp(null);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Employees" breadcrumb="Employees">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[var(--foreground)]">
              Employee Management
            </h2>
            <p className="text-[13px] text-[var(--bronze)]">
              {filtered.length} of {employees.length} employees
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-[#641E26] px-4 py-2 text-[14px] font-semibold text-[#F8F5F2] ring-1 ring-[#9B4546]/50 hover:bg-[#81343A]"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        </div>

        {/* Search & Filter */}
        <Card className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bronze)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, code, or email..."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] py-2 pl-9 pr-3 text-[13px] text-[var(--foreground)] placeholder:text-[var(--bronze)]/60 focus:border-[#9B4546] focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </Card>

        {/* Employee Table */}
        <Card className="overflow-hidden">
          <CardHeader
            title="Employee List"
            subtitle="Select an employee to view details, edit, or deactivate"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-inset)] text-[11px] font-semibold uppercase tracking-wider text-[var(--bronze)]">
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[13px]">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-[var(--bronze)]"
                    >
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((emp) => (
                    <tr
                      key={emp.id}
                      onClick={() => setSelectedEmp(emp)}
                      className="cursor-pointer hover:bg-[var(--surface-inset)]/60 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <Avatar initials={emp.avatarInitials} size="sm" />
                          <div>
                            <p className="font-semibold text-[var(--foreground)]">
                              {emp.fullName}
                            </p>
                            <p className="text-[11px] text-[var(--bronze)]">
                              {emp.designation} · {emp.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[12px] text-[var(--foreground)]">
                        {emp.employeeCode}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[var(--bronze)]">
                        {emp.role === "owner_admin" ? "Admin" : "Employee"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                            emp.status === "active"
                              ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                              : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                          )}
                        >
                          {emp.status}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-2.5 py-1 text-[12px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEmployeeStatus(
                                emp.id,
                                emp.status === "active" ? "inactive" : "active"
                              )
                            }
                            className={cn(
                              "rounded-lg px-2.5 py-1 text-[12px] font-medium",
                              emp.status === "active"
                                ? "border border-[var(--status-danger-border)] text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
                                : "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            )}
                          >
                            {emp.status === "active"
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Employee Detail Modal */}
      <AnimatePresence>
        {selectedEmp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setSelectedEmp(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <Avatar initials={selectedEmp.avatarInitials} size="lg" />
                  <div>
                    <h3 className="text-[18px] font-bold text-[var(--foreground)]">
                      {selectedEmp.fullName}
                    </h3>
                    <p className="text-[13px] text-[var(--bronze)]">
                      {selectedEmp.designation} · {selectedEmp.employeeCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmp(null)}
                  className="rounded-lg p-1.5 text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                {[
                  { label: "Email", value: selectedEmp.email, icon: Mail },
                  {
                    label: "Phone",
                    value: selectedEmp.phone || "Not set",
                    icon: Phone,
                  },
                  {
                    label: "Role",
                    value:
                      selectedEmp.role === "owner_admin" ? "Admin" : "Employee",
                    icon: Shield,
                  },
                  {
                    label: "Joined",
                    value: selectedEmp.joiningDate || "—",
                    icon: Shield,
                  },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.label}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-inset)] p-3 flex items-start gap-2.5"
                    >
                      <Icon className="mt-0.5 h-3.5 w-3.5 text-[#9B4546] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-[var(--bronze)]">
                          {f.label}
                        </p>
                        <p className="mt-0.5 font-medium text-[var(--foreground)] truncate">
                          {f.value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setEmployeeStatus(
                      selectedEmp.id,
                      selectedEmp.status === "active" ? "inactive" : "active"
                    );
                    setSelectedEmp(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3.5 py-2 text-[12px] font-medium text-[var(--foreground)] hover:border-[#81343A]"
                >
                  <UserX className="h-3.5 w-3.5" />
                  {selectedEmp.status === "active" ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedEmp;
                    setSelectedEmp(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#641E26] px-4 py-2 text-[12px] font-semibold text-[#F8F5F2] hover:bg-[#81343A]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Details
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Employee Modal */}
      <AnimatePresence>
        {formModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setFormModal(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[16px] font-semibold text-[var(--foreground)]">
                  {formModal.mode === "add"
                    ? "Add Employee"
                    : `Edit ${formModal.emp?.fullName}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="rounded-lg p-1 text-[var(--bronze)] hover:bg-[var(--surface-inset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {formError && (
                <div className="mb-3 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-fg)]">
                  {formError}
                </div>
              )}

              <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Employee Code
                    </label>
                    <input
                      type="text"
                      required
                      value={fCode}
                      onChange={(e) => setFCode(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Work Email
                    </label>
                    <input
                      type="email"
                      required
                      disabled={formModal.mode === "edit"}
                      value={fEmail}
                      onChange={(e) => setFEmail(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={fPhone}
                      onChange={(e) => setFPhone(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      required
                      value={fDesignation}
                      onChange={(e) => setFDesignation(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Role
                    </label>
                    <select
                      value={fRole}
                      onChange={(e) => setFRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    >
                      <option value="employee">Employee</option>
                      <option value="owner_admin">Admin</option>
                    </select>
                  </div>
                </div>

                {formModal.mode === "add" && (
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--bronze)] mb-1">
                      Initial Password (optional — min 8 chars; leave empty to
                      send invite email)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      value={fInitialPassword}
                      onChange={(e) => setFInitialPassword(e.target.value)}
                      placeholder="Set initial password or leave blank to invite"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-3 py-2 text-[13px] text-[var(--foreground)] focus:border-[#9B4546] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setFormModal(null)}
                    className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--surface-inset)] px-4 py-2 text-[13px] font-medium text-[var(--foreground)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[40px] rounded-lg bg-[#641E26] px-4 py-2 text-[13px] font-semibold text-[#F8F5F2] hover:bg-[#81343A] disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : formModal.mode === "add"
                        ? "Create Employee"
                        : "Save Changes"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
