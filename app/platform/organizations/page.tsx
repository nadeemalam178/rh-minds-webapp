"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Eye,
  PauseCircle,
  Plus,
  UserPlus,
} from "lucide-react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { useAuth } from "@/components/providers/auth-provider";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  SearchField,
  SemanticBadge,
} from "@/components/ui/primitives";

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  status: "active" | "suspended" | "deactivated";
  plan: string;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
  isFirstParty?: boolean;
  activeMembers: number;
  ownerAdminCount: number;
  pendingInvites: number;
}

export default function PlatformOrganizationsPage() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Create Organization modal
  const [showCreate, setShowCreate] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [plan, setPlan] = useState("enterprise");
  const [industry, setIndustry] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Invite Owner Admin modal
  const [inviteOrg, setInviteOrg] = useState<OrgRow | null>(null);
  const [invEmail, setInvEmail] = useState("");
  const [invName, setInvName] = useState("");
  const [invDesignation, setInvDesignation] = useState("Owner Admin");
  const [invPhone, setInvPhone] = useState("");
  const [invResult, setInvResult] = useState<string | null>(null);
  const [invError, setInvError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  // Suspend / Activate dialog
  const [statusTarget, setStatusTarget] = useState<OrgRow | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(
        `/api/platform/organizations?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to fetch organizations.");
      } else {
        setOrgs(json.organizations ?? []);
      }
    } catch {
      setError("Network error loading organizations.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadOrganizations();
    });
  }, [loadOrganizations]);

  useEffect(() => {
    if (typeof window === "undefined" || orgs.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("invite") === "rh-minds") {
      const rhOrg = orgs.find((o) => o.isFirstParty || o.slug === "rh-minds");
      if (rhOrg) {
        queueMicrotask(() => setInviteOrg(rhOrg));
      }
    }
  }, [orgs]);

  const handleNameChange = (val: string) => {
    setOrgName(val);
    const autoSlug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setOrgSlug(autoSlug);
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/platform/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          slug: orgSlug,
          contactEmail,
          contactPhone,
          plan,
          industry,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json.error ?? "Could not create organization.");
      } else {
        setShowCreate(false);
        setOrgName("");
        setOrgSlug("");
        setContactEmail("");
        setContactPhone("");
        setIndustry("");
        await loadOrganizations();
      }
    } catch {
      setCreateError("Network error while creating organization.");
    } finally {
      setCreating(false);
    }
  };

  const handleInviteOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteOrg) return;
    setInvError(null);
    setInvResult(null);
    setInviting(true);
    try {
      const res = await fetch("/api/platform/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: inviteOrg.id,
          email: invEmail,
          fullName: invName,
          designation: invDesignation,
          phone: invPhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInvError(json.error ?? "Failed to send invitation.");
      } else {
        setInvResult(
          json.emailDispatched
            ? `Invitation created and email dispatched to ${invEmail}.`
            : `Invitation recorded. ${json.emailNotice ?? ""}`
        );
        setInvEmail("");
        setInvName("");
        setInvPhone("");
        await loadOrganizations();
      }
    } catch {
      setInvError("Network error while creating invitation.");
    } finally {
      setInviting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus =
      statusTarget.status === "active" ? "suspended" : "active";
    setUpdatingStatus(true);
    try {
      const res = await fetch(
        `/api/platform/organizations/${statusTarget.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            reason:
              statusReason.trim() ||
              `Status changed to ${nextStatus} by Platform Super Admin`,
          }),
        }
      );
      if (res.ok) {
        setStatusTarget(null);
        setStatusReason("");
        await loadOrganizations();
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <PlatformShell
      email={user?.email ?? "Super Admin"}
      title="Organizations"
      subtitle="Manage first-party and customer organizations, Owner Admin onboarding, and tenant activation."
      actions={
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setCreateError(null);
            setShowCreate(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Organization
        </Button>
      }
    >
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by organization name, slug, or contact email..."
          className="flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by organization status"
          className="h-9 rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-xs sm:text-sm text-[#E9DED6] focus:border-[#9B4546] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {error && (
        <ErrorState message={error} onRetry={() => void loadOrganizations()} />
      )}

      {loading ? (
        <div className="h-52 animate-pulse rounded-xl border border-[#332A2A] bg-[#1C1818]" />
      ) : orgs.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No organizations found"
          description="Create a customer organization or clear your search filters."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden lg:block overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#3D3232] bg-[#1C1818] text-[#A88B78]">
                <tr>
                  <th className="px-4 py-3 font-medium">Organization</th>
                  <th className="px-4 py-3 font-medium">Tier &amp; Status</th>
                  <th className="px-4 py-3 font-medium">Members</th>
                  <th className="px-4 py-3 font-medium">Owner Admins</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#332A2A]">
                {orgs.map((org) => (
                  <tr
                    key={org.id}
                    className="hover:bg-[#1E1919]/70 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#E9DED6]">
                          {org.name}
                        </span>
                        <SemanticBadge
                          tone={org.isFirstParty ? "firstParty" : "customer"}
                        >
                          {org.isFirstParty ? "First-Party" : "Customer"}
                        </SemanticBadge>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#A88B78]">
                        /{org.slug}
                        {org.contact_email ? ` · ${org.contact_email}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <SemanticBadge
                          tone={org.status === "active" ? "success" : "warning"}
                        >
                          {org.status}
                        </SemanticBadge>
                        <span className="text-[#A88B78] capitalize">
                          {org.plan}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#E9DED6] tabular-nums">
                      {org.activeMembers}
                    </td>
                    <td className="px-4 py-3.5 text-[#E9DED6] tabular-nums">
                      {org.ownerAdminCount} active
                      {org.pendingInvites > 0 && (
                        <span className="ml-1.5 text-[11px] text-[#E8C78B]">
                          ({org.pendingInvites} pending)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#A88B78] tabular-nums">
                      {new Date(org.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setInviteOrg(org);
                            setInvError(null);
                            setInvResult(null);
                          }}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Invite Owner
                        </Button>
                        {!org.isFirstParty && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setStatusTarget(org)}
                          >
                            {org.status === "active" ? (
                              <>
                                <PauseCircle className="h-3.5 w-3.5 text-[#E8C78B]" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#9CE0BE]" />
                                Activate
                              </>
                            )}
                          </Button>
                        )}
                        <Link href={`/platform/organizations/${org.id}`}>
                          <Button variant="primary" size="sm">
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile & Tablet Cards */}
          <div className="space-y-3 lg:hidden">
            {orgs.map((org) => (
              <Card key={org.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#E9DED6] truncate">
                        {org.name}
                      </span>
                      <SemanticBadge
                        tone={org.isFirstParty ? "firstParty" : "customer"}
                      >
                        {org.isFirstParty ? "First-Party" : "Customer"}
                      </SemanticBadge>
                    </div>
                    <div className="text-xs text-[#A88B78]">/{org.slug}</div>
                  </div>
                  <SemanticBadge
                    tone={org.status === "active" ? "success" : "warning"}
                  >
                    {org.status}
                  </SemanticBadge>
                </div>
                <div className="text-xs text-[#A88B78]">
                  {org.activeMembers} members · {org.ownerAdminCount} Owner
                  Admin(s) · {org.pendingInvites} pending
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setInviteOrg(org);
                      setInvError(null);
                      setInvResult(null);
                    }}
                  >
                    Invite Owner
                  </Button>
                  {!org.isFirstParty && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => setStatusTarget(org)}
                    >
                      {org.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                  )}
                  <Link
                    href={`/platform/organizations/${org.id}`}
                    className="w-full"
                  >
                    <Button variant="primary" size="sm" className="w-full">
                      View Organization Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Create Organization Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Customer Organization"
        subtitle="Creates a strictly isolated tenant with a unique slug."
      >
        {createError && (
          <div className="rounded-lg border border-[#9B4546]/60 bg-[#641E26]/30 p-3 text-xs text-[#F4B8B8]">
            {createError}
          </div>
        )}
        <form onSubmit={handleCreateOrg} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#E9DED6] mb-1">
              Organization Name *
            </label>
            <input
              required
              value={orgName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Acme Workforce Pvt Ltd"
              className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#E9DED6] mb-1">
              Unique Slug *
            </label>
            <input
              required
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="acme-workforce"
              className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="ops@acme.com"
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Contact Phone
              </label>
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98200..."
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Plan
              </label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              >
                <option value="enterprise">Enterprise</option>
                <option value="growth">Growth</option>
                <option value="starter">Starter</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Industry
              </label>
              <input
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Technology / Retail"
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Create Organization
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invite Owner Admin Modal */}
      <Modal
        open={Boolean(inviteOrg)}
        onClose={() => setInviteOrg(null)}
        title="Invite New Owner Admin"
        subtitle={inviteOrg ? `Target: ${inviteOrg.name}` : undefined}
      >
        {invError && (
          <div className="rounded-lg border border-[#9B4546]/60 bg-[#641E26]/30 p-3 text-xs text-[#F4B8B8]">
            {invError}
          </div>
        )}
        {invResult && (
          <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success-fg)]">
            {invResult}
          </div>
        )}
        <form onSubmit={handleInviteOwner} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#E9DED6] mb-1">
              Owner Admin Full Name *
            </label>
            <input
              required
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              placeholder="Priya Nair"
              className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#E9DED6] mb-1">
              Work Email *
            </label>
            <input
              required
              type="email"
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="priya@company.com"
              className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Designation
              </label>
              <input
                value={invDesignation}
                onChange={(e) => setInvDesignation(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#E9DED6] mb-1">
                Phone
              </label>
              <input
                value={invPhone}
                onChange={(e) => setInvPhone(e.target.value)}
                placeholder="+91..."
                className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#A88B78]">
            For an existing authenticated user, open{" "}
            <strong className="text-[#E9DED6]">Details</strong> and use{" "}
            <strong className="text-[#E9DED6]">
              Assign Existing User as Owner Admin
            </strong>
            .
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setInviteOrg(null)}
            >
              Close
            </Button>
            <Button type="submit" variant="primary" loading={inviting}>
              Send Owner Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Suspend / Activate Confirmation Modal */}
      <Modal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title={
          statusTarget?.status === "active"
            ? `Suspend ${statusTarget.name}?`
            : `Reactivate ${statusTarget?.name ?? ""}?`
        }
      >
        <p className="text-xs text-[#A88B78]">
          {statusTarget?.status === "active"
            ? "Suspending blocks ordinary employees, managers, and Owner Admins from accessing organization data while preserving all historical records."
            : "Reactivating restores ordinary organization access for active members."}
        </p>
        <div>
          <label className="block text-xs font-medium text-[#E9DED6] mb-1">
            Audit Reason
          </label>
          <input
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            placeholder="Reason recorded in immutable audit logs..."
            className="h-9 w-full rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-sm text-[#E9DED6]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStatusTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={
              statusTarget?.status === "active" ? "destructive" : "primary"
            }
            loading={updatingStatus}
            onClick={handleToggleStatus}
          >
            Confirm
          </Button>
        </div>
      </Modal>
    </PlatformShell>
  );
}
