import { NextResponse } from "next/server";
import { requireOrganizationRole } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await requireOrganizationRole(["owner_admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const orgId = auth.ctx.organizationId;
  if (!orgId) {
    return NextResponse.json(
      { error: "No active organization context for this administrator." },
      { status: 400 }
    );
  }

  const { origin } = new URL(request.url);
  const body = (await request.json()) as {
    employeeCode?: string;
    fullName?: string;
    email?: string;
    phone?: string;
    departmentId?: string | null;
    teamId?: string | null;
    designation?: string;
    managerMembershipId?: string | null;
    joiningDate?: string;
    role?: "owner_admin" | "employee";
    initialPassword?: string;
  };

  if (
    !body.email?.trim() ||
    !body.fullName?.trim() ||
    !body.employeeCode?.trim()
  ) {
    return NextResponse.json(
      { error: "Full name, employee code, and email are required." },
      { status: 400 }
    );
  }

  if (body.initialPassword && body.initialPassword.length < 8) {
    return NextResponse.json(
      { error: "Initial password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  const allowedRole =
    body.role === "owner_admin" ? "owner_admin" : "employee";

  const admin = createSupabaseAdminClient();
  const normalizedEmail = body.email.trim().toLowerCase();
  const cleanCode = body.employeeCode.trim();

  // 1. Prevent duplicate employee_code within this organization
  const { data: dupCode } = await admin
    .from("organization_memberships")
    .select("id")
    .eq("organization_id", orgId)
    .ilike("employee_code", cleanCode)
    .maybeSingle();

  if (dupCode) {
    return NextResponse.json(
      { error: `Employee ID "${cleanCode}" already exists in this organization.` },
      { status: 409 }
    );
  }

  // 2. Prevent cross-organization department/team/manager references
  if (body.departmentId) {
    const { data: dept } = await admin
      .from("departments")
      .select("id")
      .eq("id", body.departmentId)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!dept) {
      return NextResponse.json(
        { error: "Selected department does not belong to this organization." },
        { status: 400 }
      );
    }
  }

  if (body.teamId) {
    const { data: team } = await admin
      .from("teams")
      .select("id")
      .eq("id", body.teamId)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!team) {
      return NextResponse.json(
        { error: "Selected team does not belong to this organization." },
        { status: 400 }
      );
    }
  }

  if (body.managerMembershipId) {
    const { data: mgr } = await admin
      .from("organization_memberships")
      .select("id")
      .eq("id", body.managerMembershipId)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!mgr) {
      return NextResponse.json(
        { error: "Selected manager does not belong to this organization." },
        { status: 400 }
      );
    }
  }

  // 3. Look up existing profile by email; prevent cross-tenant profile takeover or forced enrollment
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, status")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  let targetUserId = existingProfile?.id;
  let invitedNewUser = false;

  if (!targetUserId) {
    if (body.initialPassword) {
      const { data: created, error: createErr } =
        await admin.auth.admin.createUser({
          email: normalizedEmail,
          password: body.initialPassword,
          email_confirm: true,
          user_metadata: { full_name: body.fullName.trim() },
        });
      if (createErr || !created.user) {
        return NextResponse.json(
          {
            error:
              createErr?.message ?? "Failed to create employee auth account.",
          },
          { status: 400 }
        );
      }
      targetUserId = created.user.id;
    } else {
      const { data: invited, error: inviteErr } =
        await admin.auth.admin.inviteUserByEmail(normalizedEmail, {
          redirectTo: `${origin}/auth/callback?next=/auth/reset-password`,
          data: { full_name: body.fullName.trim() },
        });

      if (inviteErr || !invited.user) {
        return NextResponse.json(
          {
            error:
              inviteErr?.message ?? "Failed to invite new employee auth user.",
          },
          { status: 400 }
        );
      }
      targetUserId = invited.user.id;
      invitedNewUser = true;
    }
  } else {
    // Prevent duplicate membership for the same user in this organization
    const { data: dupMember } = await admin
      .from("organization_memberships")
      .select("id, status")
      .eq("organization_id", orgId)
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (dupMember) {
      return NextResponse.json(
        {
          error:
            "This user already has a membership record in this organization.",
        },
        { status: 409 }
      );
    }

    // Never allow a tenant Owner Admin to reactivate a suspended/deactivated global account
    if (existingProfile?.status && existingProfile.status !== "active") {
      return NextResponse.json(
        {
          error:
            "This account is currently suspended or deactivated and cannot be added.",
        },
        { status: 403 }
      );
    }

    // Block cross-tenant silent enrollment of users belonging to other organizations or Platform Super Admins
    if (!auth.ctx.isSuperAdmin) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists on the platform. Use an organization-specific email or contact Platform Support.",
        },
        { status: 409 }
      );
    }
  }

  // Only create/update global profile for newly provisioned users; never overwrite an existing user's profile
  if (!existingProfile) {
    await admin.from("profiles").upsert(
      {
        id: targetUserId,
        email: normalizedEmail,
        full_name: body.fullName.trim(),
        phone: body.phone?.trim() || null,
        status: "active",
      },
      { onConflict: "id" }
    );
  }

  const { data: membership, error: memErr } = await admin
    .from("organization_memberships")
    .insert({
      organization_id: orgId,
      user_id: targetUserId,
      role_code: allowedRole,
      employee_code: cleanCode,
      designation: body.designation?.trim() || "Team Member",
      department_id: body.departmentId || null,
      team_id: body.teamId || null,
      manager_membership_id: body.managerMembershipId || null,
      joining_date: body.joiningDate || new Date().toISOString().slice(0, 10),
      status: "active",
    })
    .select("id")
    .single();

  if (memErr || !membership) {
    return NextResponse.json(
      { error: memErr?.message ?? "Failed to create employee membership." },
      { status: 400 }
    );
  }

  if (body.teamId) {
    await admin.from("team_members").insert({
      organization_id: orgId,
      team_id: body.teamId,
      membership_id: membership.id,
    });
  }

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: auth.ctx.isSuperAdmin ? "super_admin" : "owner_admin",
    p_organization_id: orgId,
    p_action: "EMPLOYEE_CREATED",
    p_target_table: "organization_memberships",
    p_target_record_id: membership.id,
    p_before_data: null,
    p_after_data: {
      employee_code: cleanCode,
      role_code: allowedRole,
      invited_new_user: invitedNewUser,
    },
    p_reason: "Onboarded via Owner Admin employee directory",
  });

  return NextResponse.json(
    { ok: true, id: membership.id, invitedNewUser },
    { status: 201 }
  );
}
