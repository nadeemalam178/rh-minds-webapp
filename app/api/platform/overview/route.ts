import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdminClient();
  const [orgsRes, profilesRes, membersRes, invitesRes, auditsRes] =
    await Promise.all([
      admin
        .from("organizations")
        .select("id, name, slug, status, plan, metadata, created_at")
        .order("created_at", { ascending: false }),
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin
        .from("organization_memberships")
        .select("id, organization_id, role_code, status")
        .eq("status", "active"),
      admin
        .from("owner_admin_invitations")
        .select("id, organization_id, status, expires_at")
        .eq("status", "pending"),
      admin
        .from("audit_logs")
        .select(
          "id, actor_user_id, actor_role, organization_id, action, target_table, target_record_id, reason, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

  if (orgsRes.error) {
    return NextResponse.json({ error: orgsRes.error.message }, { status: 500 });
  }

  const orgs = orgsRes.data ?? [];
  const activeMembers = membersRes.data ?? [];
  const pendingInvites = invitesRes.data ?? [];
  const orgNameMap = new Map(orgs.map((o) => [o.id, o.name]));

  const memberCountByOrg = new Map<string, number>();
  const ownerCountByOrg = new Map<string, number>();
  for (const m of activeMembers) {
    memberCountByOrg.set(
      m.organization_id,
      (memberCountByOrg.get(m.organization_id) ?? 0) + 1
    );
    if (m.role_code === "owner_admin") {
      ownerCountByOrg.set(
        m.organization_id,
        (ownerCountByOrg.get(m.organization_id) ?? 0) + 1
      );
    }
  }

  const pendingByOrg = new Map<string, number>();
  for (const inv of pendingInvites) {
    pendingByOrg.set(
      inv.organization_id,
      (pendingByOrg.get(inv.organization_id) ?? 0) + 1
    );
  }

  const enrichedOrgs = orgs
    .map((o) => {
      const meta = (o.metadata as Record<string, unknown> | null) ?? {};
      const isFirstParty =
        o.slug === "rh-minds" || meta.is_first_party === true;
      return {
        ...o,
        isFirstParty,
        activeMembers: memberCountByOrg.get(o.id) ?? 0,
        ownerAdminCount: ownerCountByOrg.get(o.id) ?? 0,
        pendingInvites: pendingByOrg.get(o.id) ?? 0,
      };
    })
    .sort((a, b) => Number(b.isFirstParty) - Number(a.isFirstParty));

  const firstPartyOrg = enrichedOrgs.find((o) => o.isFirstParty) ?? null;
  const customerOrgs = enrichedOrgs.filter((o) => !o.isFirstParty);

  // Monthly organization growth aggregation (last 6 months / buckets from real created_at)
  const growthMap = new Map<string, number>();
  for (const o of orgs) {
    const dt = new Date(o.created_at);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    growthMap.set(key, (growthMap.get(key) ?? 0) + 1);
  }
  const growthSeries = Array.from(growthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  return NextResponse.json({
    metrics: {
      totalOrganizations: orgs.length,
      activeOrganizations: orgs.filter((o) => o.status === "active").length,
      suspendedOrganizations: orgs.filter((o) => o.status === "suspended").length,
      customerOrganizations: customerOrgs.length,
      totalRegisteredUsers: profilesRes.count ?? 0,
      activeEmployeesAcrossOrgs: activeMembers.length,
      pendingOwnerInvitations: pendingInvites.length,
    },
    firstPartyOrg,
    recentOrganizations: enrichedOrgs.slice(0, 6),
    recentAuditEvents: (auditsRes.data ?? []).map((a) => ({
      ...a,
      organization_name: a.organization_id
        ? orgNameMap.get(a.organization_id) ?? "Organization"
        : "Platform",
    })),
    growthSeries,
  });
}
