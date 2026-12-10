import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const status = searchParams.get("status")?.trim() ?? "all";

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("organizations")
    .select(
      "id, name, slug, status, plan, contact_email, contact_phone, metadata, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  if (status !== "all" && ["active", "suspended", "deactivated"].includes(status)) {
    query = query.eq("status", status);
  }

  const [orgsRes, memRes, invRes] = await Promise.all([
    query,
    admin
      .from("organization_memberships")
      .select("organization_id, role_code, status"),
    admin
      .from("owner_admin_invitations")
      .select("organization_id, status")
      .eq("status", "pending"),
  ]);

  if (orgsRes.error) {
    return NextResponse.json({ error: orgsRes.error.message }, { status: 500 });
  }

  const memberStats = new Map<
    string,
    { active: number; ownerAdmins: number }
  >();
  for (const m of memRes.data ?? []) {
    const entry = memberStats.get(m.organization_id) ?? {
      active: 0,
      ownerAdmins: 0,
    };
    if (m.status === "active") {
      entry.active += 1;
      if (m.role_code === "owner_admin") entry.ownerAdmins += 1;
    }
    memberStats.set(m.organization_id, entry);
  }

  const pendingInvitesByOrg = new Map<string, number>();
  for (const inv of invRes.data ?? []) {
    pendingInvitesByOrg.set(
      inv.organization_id,
      (pendingInvitesByOrg.get(inv.organization_id) ?? 0) + 1
    );
  }

  const filtered = (orgsRes.data ?? [])
    .filter((o) => {
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        (o.contact_email ?? "").toLowerCase().includes(q)
      );
    })
    .map((o) => {
      const stats = memberStats.get(o.id) ?? { active: 0, ownerAdmins: 0 };
      const meta = (o.metadata as Record<string, unknown> | null) ?? {};
      const isFirstParty =
        o.slug === "rh-minds" || meta.is_first_party === true;
      return {
        ...o,
        isFirstParty,
        activeMembers: stats.active,
        ownerAdminCount: stats.ownerAdmins,
        pendingInvites: pendingInvitesByOrg.get(o.id) ?? 0,
      };
    })
    .sort((a, b) => Number(b.isFirstParty) - Number(a.isFirstParty));

  return NextResponse.json({ organizations: filtered });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    name?: string;
    slug?: string;
    plan?: string;
    contactEmail?: string;
    contactPhone?: string;
    industry?: string;
  };

  const cleanName = body.name?.trim() ?? "";
  const cleanSlug = body.slug?.trim().toLowerCase() ?? "";

  if (!cleanName || !cleanSlug) {
    return NextResponse.json(
      { error: "Organization name and slug are required." },
      { status: 400 }
    );
  }

  if (!SLUG_REGEX.test(cleanSlug)) {
    return NextResponse.json(
      {
        error:
          "Slug may only contain lowercase letters, numbers, and single hyphens.",
      },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  const { data: existing } = await admin
    .from("organizations")
    .select("id")
    .eq("slug", cleanSlug)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: `An organization with slug "${cleanSlug}" already exists.` },
      { status: 409 }
    );
  }

  const { data, error } = await admin
    .from("organizations")
    .insert({
      name: cleanName,
      slug: cleanSlug,
      plan: body.plan?.trim() || "enterprise",
      contact_email: body.contactEmail?.trim() || null,
      contact_phone: body.contactPhone?.trim() || null,
      metadata: body.industry?.trim()
        ? { industry: body.industry.trim() }
        : {},
    })
    .select(
      "id, name, slug, status, plan, contact_email, contact_phone, metadata, created_at"
    )
    .single();

  if (error) {
    const status = error.code === "23505" ? 409 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: "super_admin",
    p_organization_id: data.id,
    p_action: "ORGANIZATION_CREATED",
    p_target_table: "organizations",
    p_target_record_id: data.id,
    p_before_data: null,
    p_after_data: {
      name: data.name,
      slug: data.slug,
      plan: data.plan,
      status: data.status,
    },
    p_reason: "Created via Platform Super Admin Control Center",
  });

  return NextResponse.json({ organization: data }, { status: 201 });
}
