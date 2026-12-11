"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { useAuth } from "@/components/providers/auth-provider";
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  KpiCard,
  Modal,
  SemanticBadge,
} from "@/components/ui/primitives";

interface OrgDetailsResponse {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: "active" | "suspended" | "deactivated";
    plan: string;
    contact_email: string | null;
    contact_phone: string | null;
    metadata: Record<string, unknown>;
    isFirstParty?: boolean;
    created_at: string;
    updated_at: string;
  };
  stats: {
    totalMembers: number;
    activeMembers: number;
    ownerAdminCount: number;
    departmentCount: number;
    teamCount: number;
  };
  ownerAdmins: {
    id: string;
    full_name: string;
    email: string;
    designation: string;
    status: string;
  }[];
  members: {
    id: string;
    full_name: string;
    email: string;
    role_code: string;
    employee_code: string;
    designation: string;
    status: string;
    joining_date: string;
  }[];
  invitations: {
    id: string;
    email: string;
    full_name: string;
    designation: string;
    status: string;
    expires_at: string;
    created_at: string;
  }[];
  auditLogs: {
    id: string;
    actor_role: string;
    action: string;
    target_table: string;
    reason: string | null;
    created_at: string;
  }[];
}

export default function PlatformOrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const orgId = params?.id ?? "";
  const { user } = useAuth();
  const [data, setData] = useState<OrgDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  // Assign existing user as Owner Admin
  const [showAssignExisting, setShowAssignExisting] = useState(false);
  const [existingUsers, setExistingUsers] = useState<
    { id: string; full_name: string; email: string }[]
  >([]);
  const [assignEmail, setAssignEmail] = useState("");
  const [assignDesignation, setAssignDesignation] = useState("Owner Admin");
  const [assignCode, setAssignCode] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform/organizations/${orgId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load organization.");
      } else {
        setData(json as OrgDetailsResponse);
      }
    } catch {
      setError("Network error loading organization details.");
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadDetail();
    });
  }, [loadDetail]);

  const handleStatusChange = async () => {
    if (!data) return;
    const nextStatus =
      data.organization.status === "active" ? "suspended" : "active";
    setBusy(true);
    try {
      const res = await fetch(`/api/platform/organizations/${orgId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          reason:
            reason.trim() ||
            `Organization ${nextStatus} from Organization Details`,
        }),
      });
      if (res.ok) {
        setConfirmToggle(false);
        setReason("");
        await loadDetail();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleInviteAction = async (
    inviteId: string,
    action: "resend" | "revoke"
  ) => {
    await fetch(`/api/platform/invitations/${inviteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    await loadDetail();
  };

  const openAssignExistingModal = async () => {
    setAssignError(null);
    setAssignEmail("");
    setAssignCode("");
    setShowAssignExisting(true);
    try {
      const res = await fetch(
        `/api/platform/organizations/${orgId}/assign-owner`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        setExistingUsers(json.users ?? []);
      }
    } catch {
      // Manual email entry still works
    }
  };

  const handleAssignExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError(null);
    setAssigning(true);
    try {
      const res = await fetch(
        `/api/platform/organizations/${orgId}/assign-owner`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: assignEmail,
            designation: assignDesignation,
            employeeCode: assignCode || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setAssignError(json.error ?? "Failed to assign Owner Admin.");
      } else {
        setShowAssignExisting(false);
        await loadDetail();
      }
    } catch {
      setAssignError("Network error while assigning Owner Admin.");
    } finally {
      setAssigning(false);
    }
  };

  return (
    <PlatformShell
      email={user?.email ?? "Super Admin"}
      title={data?.organization.name ?? "Organization Details"}
      subtitle={
        data
          ? `/${data.organization.slug} · Created ${new Date(
              data.organization.created_at
            ).toLocaleDateString()}`
          : "Loading organization profile..."
      }
      actions={
        <>
          <Link href="/platform/organizations">
            <Button variant="secondary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </Link>
          {data && (
            <Button
              variant="primary"
              size="md"
              onClick={() => void openAssignExistingModal()}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Assign Existing User as Owner Admin
            </Button>
          )}
          {data && !data.organization.isFirstParty && (
            <Button
              variant="destructive"
              size="md"
              onClick={() => setConfirmToggle(true)}
            >
              {data.organization.status === "active" ? (
                <>
                  <PauseCircle className="h-3.5 w-3.5" />
                  Suspend Organization
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Reactivate Organization
                </>
              )}
            </Button>
          )}
        </>
      }
    >
      {loading && (
        <div className="h-48 animate-pulse rounded-xl border border-[#332A2A] bg-[#1C1818]" />
      )}

      {!loading && error && (
        <ErrorState message={error} onRetry={() => void loadDetail()} />
      )}

      {!loading && !error && data && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SemanticBadge
              tone={data.organization.isFirstParty ? "firstParty" : "customer"}
            >
              {data.organization.isFirstParty
                ? "First-Party Organization"
                : "Customer Organization"}
            </SemanticBadge>
            <SemanticBadge
              tone={
                data.organization.status === "active" ? "success" : "warning"
              }
            >
              Status: {data.organization.status}
            </SemanticBadge>
            <SemanticBadge tone="neutral">
              Plan: {data.organization.plan}
            </SemanticBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Active Employees"
              value={`${data.stats.activeMembers} / ${data.stats.totalMembers}`}
              note="Active / Total memberships"
              icon={<Users className="h-4 w-4" />}
              tone="neutral"
            />
            <KpiCard
              label="Owner Admins"
              value={data.stats.ownerAdminCount}
              note="Organization-scoped admins"
              icon={<ShieldCheck className="h-4 w-4" />}
              tone={data.stats.ownerAdminCount > 0 ? "success" : "warning"}
            />
            <KpiCard
              label="Departments / Teams"
              value={`${data.stats.departmentCount} / ${data.stats.teamCount}`}
              note="Configured org structure"
              icon={<Building2 className="h-4 w-4" />}
              tone="info"
            />
            <KpiCard
              label="Primary Contact"
              value={data.organization.contact_email ? "Configured" : "Not set"}
              note={
                data.organization.contact_email ||
                data.organization.contact_phone ||
                "No contact metadata"
              }
              icon={<Mail className="h-4 w-4" />}
              tone="neutral"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Owner Admins"
                subtitle="Organization-level administrators"
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void openAssignExistingModal()}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Assign Existing
                  </Button>
                }
              />
              <div className="p-5">
                {data.ownerAdmins.length === 0 ? (
                  <EmptyState
                    icon={<ShieldCheck className="h-5 w-5" />}
                    title="No Owner Admins assigned"
                    description="Assign an existing authenticated user or send an invitation."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.ownerAdmins.map((oa) => (
                      <div
                        key={oa.id}
                        className="flex items-center justify-between rounded-lg border border-[#332A2A] bg-[#191515] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#E9DED6] truncate">
                            {oa.full_name}
                          </div>
                          <div className="text-[#A88B78] truncate">
                            {oa.email} · {oa.designation}
                          </div>
                        </div>
                        <SemanticBadge tone="success">
                          {oa.status}
                        </SemanticBadge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Owner Admin Invitations"
                subtitle="Onboarding invitations for new users"
              />
              <div className="p-5">
                {data.invitations.length === 0 ? (
                  <EmptyState
                    icon={<Mail className="h-5 w-5" />}
                    title="No invitations issued"
                    description="Use Invite Owner from Organizations to invite new users."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[#332A2A] bg-[#191515] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#E9DED6] truncate">
                            {inv.full_name} ({inv.email})
                          </div>
                          <div className="text-[11px] text-[#A88B78]">
                            Status: {inv.status} · Expires{" "}
                            {new Date(inv.expires_at).toLocaleDateString()}
                          </div>
                        </div>
                        {inv.status === "pending" && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                void handleInviteAction(inv.id, "resend")
                              }
                            >
                              <RefreshCw className="h-3 w-3" />
                              Resend
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() =>
                                void handleInviteAction(inv.id, "revoke")
                              }
                            >
                              <XCircle className="h-3 w-3" />
                              Revoke
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title={`Membership Overview (${data.members.length})`}
              subtitle="Employees, managers, and Owner Admins in this tenant"
            />
            <div className="p-5">
              {data.members.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No members enrolled yet"
                  description="Assign an Owner Admin to begin adding employees and teams."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#3D3232] text-[#A88B78]">
                      <tr>
                        <th className="py-2 pr-4">Employee</th>
                        <th className="py-2 pr-4">Code</th>
                        <th className="py-2 pr-4">Role</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#332A2A]">
                      {data.members.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-4">
                            <div className="font-medium text-[#E9DED6]">
                              {m.full_name}
                            </div>
                            <div className="text-[11px] text-[#A88B78]">
                              {m.email}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 text-[#A88B78] font-mono">
                            {m.employee_code}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-[#E9DED6]">
                            {m.role_code.replace("_", " ")}
                          </td>
                          <td className="py-2.5 pr-4">
                            <SemanticBadge
                              tone={
                                m.status === "active" ? "success" : "warning"
                              }
                            >
                              {m.status}
                            </SemanticBadge>
                          </td>
                          <td className="py-2.5 text-[#A88B78] tabular-nums">
                            {m.joining_date}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Organization Audit History"
              subtitle="Immutable event log scoped to this organization"
            />
            <div className="p-5">
              {data.auditLogs.length === 0 ? (
                <p className="text-xs text-[#A88B78] py-4 text-center">
                  No audit events recorded for this organization yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-lg border border-[#332A2A] bg-[#191515] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[#E9DED6] bg-[#641E26]/65 border border-[#9B4546]/40 px-2 py-0.5 rounded mr-2">
                          {log.action}
                        </span>
                        <span className="text-[#A88B78]">
                          {log.reason || log.target_table}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#A88B78] tabular-nums shrink-0">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {/* Assign Existing User Modal */}
      <Modal
        open={Boolean(showAssignExisting && data)}
        onClose={() => setShowAssignExisting(false)}
        title="Assign Existing User as Owner Admin"
        subtitle={
          data
            ? `Organization: ${data.organization.name} (no invitation email sent)`
            : undefined
        }
      >
        {assignError && (
          <div className="rounded-lg border border-[#9B4546]/60 bg-[#641E26]/30 p-3 text-xs text-[#F4B8B8]">
            {assignError}
          </div>
        )}
        <form onSubmit={handleAssignExisting} className="space-y-3">
          {existingUsers.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Select Existing Authenticated User
              </label>
              <select
                value={assignEmail}
                onChange={(e) => setAssignEmail(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              >
                <option value="">-- Choose user or type email below --</option>
                {existingUsers.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[#E9DED6] mb-1">
              Existing User Email *
            </label>
            <input
              required
              type="email"
              value={assignEmail}
              onChange={(e) => setAssignEmail(e.target.value)}
              placeholder="data@rhminds.org"
              className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Designation
              </label>
              <input
                value={assignDesignation}
                onChange={(e) => setAssignDesignation(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Employee Code (optional)
              </label>
              <input
                value={assignCode}
                onChange={(e) => setAssignCode(e.target.value)}
                placeholder="OWN-001"
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#A88B78]">
            Grants organization-level{" "}
            <code className="text-[#E9DED6]">owner_admin</code> membership only.
            Platform Super Admin permissions remain independent.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowAssignExisting(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={assigning}>
              Assign Owner Admin
            </Button>
          </div>
        </form>
      </Modal>

      {/* Suspend / Reactivate Modal */}
      <Modal
        open={Boolean(confirmToggle && data)}
        onClose={() => setConfirmToggle(false)}
        title={
          data?.organization.status === "active"
            ? `Suspend ${data.organization.name}?`
            : `Reactivate ${data?.organization.name ?? ""}?`
        }
      >
        <p className="text-xs text-[#A88B78]">
          This action is recorded in immutable platform audit logs.
        </p>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Audit reason..."
          className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setConfirmToggle(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={
              data?.organization.status === "active" ? "destructive" : "primary"
            }
            loading={busy}
            onClick={handleStatusChange}
          >
            Confirm
          </Button>
        </div>
      </Modal>
    </PlatformShell>
  );
}
