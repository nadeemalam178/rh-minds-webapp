import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const organizationId = searchParams.get("organizationId")?.trim() ?? "";
  const actor = searchParams.get("actor")?.trim().toLowerCase() ?? "";
  const action = searchParams.get("action")?.trim() ?? "";
  const from = searchParams.get("from")?.trim() ?? "";
  const to = searchParams.get("to")?.trim() ?? "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(
    50,
    Math.max(5, Number(searchParams.get("pageSize") || 20))
  );

  const admin = createSupabaseAdminClient();

  let query = admin
    .from("audit_logs")
    .select(
      "id, actor_user_id, actor_role, organization_id, action, target_table, target_record_id, before_data, after_data, reason, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (organizationId && organizationId !== "all") {
    if (organizationId === "platform") {
      query = query.is("organization_id", null);
    } else {
      query = query.eq("organization_id", organizationId);
    }
  }
  if (action && action !== "all") {
    query = query.eq("action", action);
  }
  if (from) {
    query = query.gte("created_at", `${from}T00:00:00.000Z`);
  }
  if (to) {
    query = query.lte("created_at", `${to}T23:59:59.999Z`);
  }

  const fromIdx = (page - 1) * pageSize;
  const toIdx = fromIdx + pageSize - 1;

  const [logsRes, orgsRes, profilesRes] = await Promise.all([
    query.range(fromIdx, toIdx),
    admin.from("organizations").select("id, name").order("name"),
    admin.from("profiles").select("id, full_name, email"),
  ]);

  if (logsRes.error) {
    return NextResponse.json({ error: logsRes.error.message }, { status: 500 });
  }

  const orgMap = new Map((orgsRes.data ?? []).map((o) => [o.id, o.name]));
  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [
      p.id,
      { full_name: p.full_name, email: p.email },
    ])
  );

  const enriched = (logsRes.data ?? [])
    .map((row) => {
      const prof = row.actor_user_id
        ? profileMap.get(row.actor_user_id)
        : undefined;
      return {
        ...row,
        actor_name: prof?.full_name ?? "System",
        actor_email: prof?.email ?? "",
        organization_name: row.organization_id
          ? orgMap.get(row.organization_id) ?? "Organization"
          : "Platform",
      };
    })
    .filter((row) => {
      if (!actor) return true;
      return (
        row.actor_name.toLowerCase().includes(actor) ||
        row.actor_email.toLowerCase().includes(actor) ||
        row.actor_role.toLowerCase().includes(actor)
      );
    });

  const total = logsRes.count ?? enriched.length;

  return NextResponse.json({
    logs: enriched,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    organizations: orgsRes.data ?? [],
  });
}
