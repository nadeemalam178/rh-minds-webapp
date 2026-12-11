"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  MailCheck,
  PauseCircle,
  RefreshCw,
  ScrollText,
  Users,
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
  SemanticBadge,
} from "@/components/ui/primitives";

interface OverviewResponse {
  metrics: {
    totalOrganizations: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    customerOrganizations: number;
    totalRegisteredUsers: number;
    activeEmployeesAcrossOrgs: number;
    pendingOwnerInvitations: number;
  };
  firstPartyOrg: {
    id: string;
    name: string;
    slug: string;
    status: string;
    plan: string;
    activeMembers: number;
    ownerAdminCount: number;
    pendingInvites: number;
  } | null;
  recentOrganizations: {
    id: string;
    name: string;
    slug: string;
    status: string;
    plan: string;
    created_at: string;
    isFirstParty?: boolean;
    activeMembers: number;
  }[];
  recentAuditEvents: {
    id: string;
    actor_role: string;
    organization_name: string;
    action: string;
    target_table: string;
    target_record_id: string;
    reason: string | null;
    created_at: string;
  }[];
  growthSeries: { month: string; count: number }[];
}

export default function PlatformDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/platform/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load platform metrics.");
      } else {
        setData(json as OverviewResponse);
      }
    } catch {
      setError("Network error while loading platform overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadOverview();
    });
  }, [loadOverview]);

  const maxGrowth = Math.max(
    1,
    ...(data?.growthSeries.map((g) => g.count) ?? [1])
  );

  return (
    <PlatformShell
      email={user?.email ?? "Super Admin"}
      title="Platform Overview"
      subtitle="Multi-tenant organization metrics, onboarding status, and platform audit stream."
      actions={
        <>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void loadOverview()}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/platform/organizations">
            <Button variant="primary" size="md">
              Manage Organizations
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </>
      }
    >
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-[#332A2A] bg-[#1C1818]"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <ErrorState message={error} onRetry={() => void loadOverview()} />
      )}

      {!loading && !error && data && (
        <>
          {data.firstPartyOrg && (
            <Card variant="oxblood" className="p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <SemanticBadge tone="firstParty">
                      First-Party Organization
                    </SemanticBadge>
                    <SemanticBadge
                      tone={
                        data.firstPartyOrg.status === "active"
                          ? "success"
                          : "warning"
                      }
                    >
                      {data.firstPartyOrg.status}
                    </SemanticBadge>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#E9DED6]">
                    {data.firstPartyOrg.name}{" "}
                    <span className="text-xs font-normal text-[#A88B78]">
                      /{data.firstPartyOrg.slug}
                    </span>
                  </h2>
                  <p className="text-xs text-[#A88B78]">
                    {data.firstPartyOrg.activeMembers} active members ·{" "}
                    {data.firstPartyOrg.ownerAdminCount} Owner Admin(s) ·{" "}
                    {data.firstPartyOrg.pendingInvites} pending invitation(s) ·{" "}
                    {data.metrics.customerOrganizations} customer tenant(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {data.firstPartyOrg.ownerAdminCount === 0 && (
                    <Link
                      href={`/platform/organizations/${data.firstPartyOrg.id}`}
                    >
                      <Button variant="primary" size="md">
                        Assign First Owner Admin
                      </Button>
                    </Link>
                  )}
                  <Link href={`/platform/organizations/${data.firstPartyOrg.id}`}>
                    <Button variant="secondary" size="md">
                      Open RH MINDS Tenant
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiCard
              label="Total Organizations"
              value={data.metrics.totalOrganizations}
              note={`${data.metrics.customerOrganizations} customer tenant(s)`}
              icon={<Building2 className="h-4 w-4" />}
              tone="neutral"
            />
            <KpiCard
              label="Active Organizations"
              value={data.metrics.activeOrganizations}
              note="Operational tenants"
              icon={<CheckCircle2 className="h-4 w-4" />}
              tone="success"
            />
            <KpiCard
              label="Suspended Organizations"
              value={data.metrics.suspendedOrganizations}
              note="Access paused at RLS layer"
              icon={<PauseCircle className="h-4 w-4" />}
              tone={data.metrics.suspendedOrganizations > 0 ? "warning" : "info"}
            />
            <KpiCard
              label="Registered Users"
              value={data.metrics.totalRegisteredUsers}
              note="Verified platform profiles"
              icon={<Users className="h-4 w-4" />}
              tone="neutral"
            />
            <KpiCard
              label="Active Employees"
              value={data.metrics.activeEmployeesAcrossOrgs}
              note="Across all organizations"
              icon={<Activity className="h-4 w-4" />}
              tone="info"
            />
            <KpiCard
              label="Pending Owner Invitations"
              value={data.metrics.pendingOwnerInvitations}
              note="Awaiting acceptance"
              icon={<MailCheck className="h-4 w-4" />}
              tone={
                data.metrics.pendingOwnerInvitations > 0 ? "danger" : "neutral"
              }
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="flex flex-col">
              <CardHeader
                title="Onboarding Growth"
                subtitle="New organizations by month"
              />
              <div className="p-5 flex-1">
                {data.growthSeries.length === 0 ? (
                  <p className="text-xs text-[#A88B78] py-8 text-center">
                    No organizations onboarded yet.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {data.growthSeries.map((pt) => (
                      <div key={pt.month} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#A88B78] font-mono">
                            {pt.month}
                          </span>
                          <span className="font-semibold text-[#E9DED6] tabular-nums">
                            {pt.count} org{pt.count === 1 ? "" : "s"}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#161313] overflow-hidden border border-[#332A2A]">
                          <div
                            className="h-full rounded-full bg-[#9B4546]"
                            style={{
                              width: `${Math.round((pt.count / maxGrowth) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="Organizations"
                subtitle="First-party and customer tenants"
                action={
                  <Link
                    href="/platform/organizations"
                    className="text-xs font-medium text-[#A88B78] hover:text-[#E9DED6]"
                  >
                    View all →
                  </Link>
                }
              />
              <div className="p-5">
                {data.recentOrganizations.length === 0 ? (
                  <EmptyState
                    icon={<Building2 className="h-5 w-5" />}
                    title="No organizations yet"
                    description="Create a customer organization to begin onboarding Owner Admins."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.recentOrganizations.map((org) => (
                      <Link
                        key={org.id}
                        href={`/platform/organizations/${org.id}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[#332A2A] bg-[#191515] px-4 py-3 hover:border-[#81343A] transition-colors"
                      >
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
                          <div className="mt-0.5 text-xs text-[#A88B78]">
                            /{org.slug} · {org.plan} · {org.activeMembers} active
                            members
                          </div>
                        </div>
                        <SemanticBadge
                          tone={org.status === "active" ? "success" : "warning"}
                        >
                          {org.status}
                        </SemanticBadge>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Recent Platform Audit Events"
              subtitle="Immutable administrative activity trail"
              action={
                <Link
                  href="/platform/audit-logs"
                  className="text-xs font-medium text-[#A88B78] hover:text-[#E9DED6]"
                >
                  Full audit log →
                </Link>
              }
            />
            <div className="p-5">
              {data.recentAuditEvents.length === 0 ? (
                <EmptyState
                  icon={<ScrollText className="h-5 w-5" />}
                  title="No audit events yet"
                  description="Sensitive platform and organization mutations will appear here."
                />
              ) : (
                <div className="space-y-2">
                  {data.recentAuditEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[#332A2A] bg-[#191515] px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#641E26]/65 border border-[#9B4546]/40 px-2 py-0.5 font-mono text-[11px] text-[#E9DED6]">
                            {ev.action}
                          </span>
                          <span className="font-medium text-[#E9DED6]">
                            {ev.organization_name}
                          </span>
                          <span className="text-[#A88B78]">
                            by {ev.actor_role}
                          </span>
                        </div>
                        {ev.reason && (
                          <p className="text-[#A88B78] truncate">{ev.reason}</p>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-[#A88B78] tabular-nums">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </PlatformShell>
  );
}
