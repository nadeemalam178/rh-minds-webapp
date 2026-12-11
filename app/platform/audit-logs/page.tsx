"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, ScrollText } from "lucide-react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { useAuth } from "@/components/providers/auth-provider";
import {
  Card,
  EmptyState,
  ErrorState,
  PaginationBar,
  SearchField,
  SemanticBadge,
} from "@/components/ui/primitives";

interface AuditLogRow {
  id: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  organization_name: string;
  action: string;
  target_table: string;
  target_record_id: string;
  reason: string | null;
  created_at: string;
}

export default function PlatformAuditLogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [organizationId, setOrganizationId] = useState("all");
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
      });
      if (organizationId !== "all") params.set("organizationId", organizationId);
      if (actor.trim()) params.set("actor", actor.trim());
      if (action !== "all") params.set("action", action);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const res = await fetch(
        `/api/platform/audit-logs?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load audit logs.");
      } else {
        setLogs(json.logs ?? []);
        setOrgs(json.organizations ?? []);
        setTotalPages(json.totalPages ?? 1);
        setTotal(json.total ?? 0);
      }
    } catch {
      setError("Network error while loading audit logs.");
    } finally {
      setLoading(false);
    }
  }, [page, organizationId, actor, action, fromDate, toDate]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLogs();
    });
  }, [loadLogs]);

  return (
    <PlatformShell
      email={user?.email ?? "Super Admin"}
      title="Platform Audit Logs"
      subtitle="Immutable security and administrative event trail across all organizations."
      actions={
        <SemanticBadge tone="neutral">
          <Lock className="h-3 w-3 text-[#9B4546]" />
          Append-Only · Immutable
        </SemanticBadge>
      }
    >
      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={organizationId}
            onChange={(e) => {
              setOrganizationId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by organization"
            className="h-9 rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-xs text-[#E9DED6]"
          >
            <option value="all">All Organizations</option>
            <option value="platform">Platform-Level Only</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          <SearchField
            value={actor}
            onChange={(val) => {
              setActor(val);
              setPage(1);
            }}
            placeholder="Filter by actor..."
          />

          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by action type"
            className="h-9 rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-xs text-[#E9DED6]"
          >
            <option value="all">All Actions</option>
            <option value="SUPER_ADMIN_PROVISIONED">
              SUPER_ADMIN_PROVISIONED
            </option>
            <option value="ORGANIZATION_CREATED">ORGANIZATION_CREATED</option>
            <option value="ORGANIZATION_SUSPENDED">
              ORGANIZATION_SUSPENDED
            </option>
            <option value="ORGANIZATION_ACTIVATED">
              ORGANIZATION_ACTIVATED
            </option>
            <option value="OWNER_ADMIN_INVITED">OWNER_ADMIN_INVITED</option>
            <option value="OWNER_ADMIN_ASSIGNED">OWNER_ADMIN_ASSIGNED</option>
            <option value="OWNER_ADMIN_ONBOARDED">OWNER_ADMIN_ONBOARDED</option>
            <option value="EMPLOYEE_CREATED">EMPLOYEE_CREATED</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
            className="h-9 rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-xs text-[#E9DED6]"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
            className="h-9 rounded-lg border border-[#3D3232] bg-[#191515] px-3 text-xs text-[#E9DED6]"
          />
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void loadLogs()} />}

      {loading ? (
        <div className="h-56 animate-pulse rounded-xl border border-[#332A2A] bg-[#1C1818]" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-5 w-5" />}
          title="No matching audit events"
          description="Adjust date range or filters to inspect platform activity."
        />
      ) : (
        <>
          <Card className="hidden lg:block overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#3D3232] bg-[#1C1818] text-[#A88B78]">
                <tr>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Organization</th>
                  <th className="px-4 py-3 font-medium">Target &amp; Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#332A2A]">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-[#1E1919]/70 transition-colors"
                  >
                    <td className="px-4 py-3 text-[#A88B78] whitespace-nowrap tabular-nums">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#641E26]/65 border border-[#9B4546]/40 px-2 py-0.5 font-mono text-[11px] text-[#E9DED6]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#E9DED6]">
                        {log.actor_name}
                      </div>
                      <div className="text-[11px] text-[#A88B78]">
                        {log.actor_role}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#E9DED6]">
                      {log.organization_name}
                    </td>
                    <td className="px-4 py-3 text-[#A88B78]">
                      <div className="text-[#E9DED6]">
                        {log.target_table} ·{" "}
                        <span className="font-mono text-[11px]">
                          {log.target_record_id.slice(0, 8)}
                        </span>
                      </div>
                      {log.reason && (
                        <div className="text-[11px] text-[#A88B78] truncate max-w-xs">
                          {log.reason}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="space-y-3 lg:hidden">
            {logs.map((log) => (
              <Card key={log.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#641E26]/65 border border-[#9B4546]/40 px-2 py-0.5 font-mono text-[11px] text-[#E9DED6]">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-[#A88B78] tabular-nums">
                    {new Date(log.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-[#E9DED6] font-medium">
                  {log.organization_name} · {log.actor_name} ({log.actor_role})
                </div>
                {log.reason && (
                  <p className="text-[11px] text-[#A88B78]">{log.reason}</p>
                )}
              </Card>
            ))}
          </div>

          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={total}
            itemLabel="events"
            onPageChange={setPage}
          />
        </>
      )}
    </PlatformShell>
  );
}
