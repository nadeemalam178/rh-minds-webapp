import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, full_name, email, status")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const users = (data ?? []).filter((u) => {
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.full_name.toLowerCase().includes(q)
    );
  });

  return NextResponse.json({ users });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: organizationId } = await context.params;
  const body = (await request.json()) as {
    email?: string;
    designation?: string;
    employeeCode?: string;
  };

  const email = body.email?.trim().toLowerCase() ?? "";
  const designation = body.designation?.trim() || "Owner Admin";
  const requestedCode = body.employeeCode?.trim();

  if (!email) {
    return NextResponse.json(
      { error: "Existing user email is required." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  const { data: org } = await admin
    .from("organizations")
    .select("id, name, status")
    .eq("id", organizationId)
    .maybeSingle();

  if (!org) {
    return NextResponse.json(
      { error: "Organization not found." },
      { status: 404 }
    );
  }
  if (org.status === "deactivated") {
    return NextResponse.json(
      { error: "Cannot assign Owner Admin to a deactivated organization." },
      { status: 400 }
    );
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("id, full_name, email, status")
    .ilike("email", email)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json(
      {
        error:
          "No existing authenticated user found with this email. Use the invitation flow for new users.",
      },
      { status: 404 }
    );
  }

  if (profile.status !== "active") {
    return NextResponse.json(
      { error: "Target user account is suspended or deactivated." },
      { status: 400 }
    );
  }

  const { data: existingMembership } = await admin
    .from("organization_memberships")
    .select("id, role_code, status, employee_code")
    .eq("organization_id", organizationId)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (
    existingMembership &&
    existingMembership.role_code === "owner_admin" &&
    existingMembership.status === "active"
  ) {
    return NextResponse.json(
      {
        error: `${profile.email} is already an active Owner Admin for ${org.name}.`,
      },
      { status: 409 }
    );
  }

  let membershipId: string;
  let beforeData: Record<string, unknown> | null = null;

  if (existingMembership) {
    beforeData = {
      role_code: existingMembership.role_code,
      status: existingMembership.status,
    };
    const { data: updated, error: updErr } = await admin
      .from("organization_memberships")
      .update({
        role_code: "owner_admin",
        designation,
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingMembership.id)
      .select("id")
      .single();

    if (updErr || !updated) {
      return NextResponse.json(
        { error: updErr?.message ?? "Failed to update membership." },
        { status: 400 }
      );
    }
    membershipId = updated.id;
  } else {
    const employeeCode =
      requestedCode || `OWN-${String(Date.now()).slice(-6)}`;
    const { data: inserted, error: insErr } = await admin
      .from("organization_memberships")
      .insert({
        organization_id: organizationId,
        user_id: profile.id,
        role_code: "owner_admin",
        employee_code: employeeCode,
        designation,
        status: "active",
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      return NextResponse.json(
        { error: insErr?.message ?? "Failed to assign Owner Admin." },
        { status: 400 }
      );
    }
    membershipId = inserted.id;
  }

  // Mark any pending invitation for this org + email as accepted
  await admin
    .from("owner_admin_invitations")
    .update({
      status: "accepted",
      accepted_user_id: profile.id,
      accepted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .ilike("email", email)
    .eq("status", "pending");

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: "super_admin",
    p_organization_id: organizationId,
    p_action: "OWNER_ADMIN_ASSIGNED",
    p_target_table: "organization_memberships",
    p_target_record_id: membershipId,
    p_before_data: beforeData,
    p_after_data: {
      user_id: profile.id,
      email: profile.email,
      role_code: "owner_admin",
      designation,
      via: "existing_user_assignment",
    },
    p_reason: `Assigned existing user ${profile.email} as Owner Admin for ${org.name}`,
  });

  return NextResponse.json(
    {
      ok: true,
      membershipId,
      userId: profile.id,
      email: profile.email,
    },
    { status: 201 }
  );
}
