import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const [orgRes, memRes, deptRes, teamRes, invRes, auditRes] =
    await Promise.all([
      admin
        .from("organizations")
        .select(
          "id, name, slug, status, plan, contact_email, contact_phone, metadata, created_at, updated_at"
        )
        .eq("id", id)
        .maybeSingle(),
      admin
        .from("organization_memberships")
        .select(
          "id, user_id, role_code, employee_code, designation, status, joining_date, created_at, profiles!organization_memberships_user_id_fkey(full_name, email, phone, status)"
        )
        .eq("organization_id", id)
        .order("created_at", { ascending: false }),
      admin
        .from("departments")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", id),
      admin
        .from("teams")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", id),
      admin
        .from("owner_admin_invitations")
        .select("*")
        .eq("organization_id", id)
        .order("created_at", { ascending: false }),
      admin
        .from("audit_logs")
        .select(
          "id, actor_user_id, actor_role, action, target_table, target_record_id, before_data, after_data, reason, created_at"
        )
        .eq("organization_id", id)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  if (orgRes.error) {
    return NextResponse.json({ error: orgRes.error.message }, { status: 500 });
  }
  if (!orgRes.data) {
    return NextResponse.json(
      { error: "Organization not found." },
      { status: 404 }
    );
  }

  const members = (memRes.data ?? []).map((m) => {
    const profRaw = m.profiles as unknown;
    const prof = (Array.isArray(profRaw) ? profRaw[0] : profRaw) as
      | { full_name?: string; email?: string; phone?: string | null; status?: string }
      | null
      | undefined;
    return {
      id: m.id,
      user_id: m.user_id,
      role_code: m.role_code,
      employee_code: m.employee_code,
      designation: m.designation,
      status: m.status,
      joining_date: m.joining_date,
      full_name: prof?.full_name ?? m.employee_code,
      email: prof?.email ?? "",
      phone: prof?.phone ?? "",
    };
  });

  const ownerAdmins = members.filter((m) => m.role_code === "owner_admin");
  const meta = (orgRes.data.metadata as Record<string, unknown> | null) ?? {};
  const isFirstParty =
    orgRes.data.slug === "rh-minds" || meta.is_first_party === true;

  return NextResponse.json({
    organization: { ...orgRes.data, isFirstParty },
    stats: {
      totalMembers: members.length,
      activeMembers: members.filter((m) => m.status === "active").length,
      ownerAdminCount: ownerAdmins.filter((m) => m.status === "active").length,
      departmentCount: deptRes.count ?? 0,
      teamCount: teamRes.count ?? 0,
    },
    ownerAdmins,
    members,
    invitations: invRes.data ?? [],
    auditLogs: auditRes.data ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    status?: "active" | "suspended";
    name?: string;
    contactEmail?: string;
    contactPhone?: string;
    plan?: string;
    reason?: string;
  };

  const admin = createSupabaseAdminClient();
  const { data: current, error: fetchErr } = await admin
    .from("organizations")
    .select("id, name, slug, status, plan, contact_email, contact_phone, metadata")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !current) {
    return NextResponse.json(
      { error: "Organization not found." },
      { status: 404 }
    );
  }

  const meta = (current.metadata as Record<string, unknown> | null) ?? {};
  const isFirstParty =
    current.slug === "rh-minds" || meta.is_first_party === true;
  if (isFirstParty && body.status === "suspended") {
    return NextResponse.json(
      {
        error:
          "The first-party organization (RH MINDS) cannot be suspended from the control center.",
      },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (body.status === "active" || body.status === "suspended") {
    patch.status = body.status;
  }
  if (body.name?.trim()) patch.name = body.name.trim();
  if (body.contactEmail !== undefined) {
    patch.contact_email = body.contactEmail.trim() || null;
  }
  if (body.contactPhone !== undefined) {
    patch.contact_phone = body.contactPhone.trim() || null;
  }
  if (body.plan?.trim()) patch.plan = body.plan.trim();

  const { data: updated, error: updateErr } = await admin
    .from("organizations")
    .update(patch)
    .eq("id", id)
    .select(
      "id, name, slug, status, plan, contact_email, contact_phone, metadata, created_at, updated_at"
    )
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  const action =
    body.status && body.status !== current.status
      ? body.status === "suspended"
        ? "ORGANIZATION_SUSPENDED"
        : "ORGANIZATION_ACTIVATED"
      : "ORGANIZATION_UPDATED";

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: "super_admin",
    p_organization_id: id,
    p_action: action,
    p_target_table: "organizations",
    p_target_record_id: id,
    p_before_data: {
      status: current.status,
      name: current.name,
      plan: current.plan,
    },
    p_after_data: {
      status: updated.status,
      name: updated.name,
      plan: updated.plan,
    },
    p_reason:
      body.reason?.trim() || `Updated by Platform Super Admin (${action})`,
  });

  return NextResponse.json({ organization: updated });
}
