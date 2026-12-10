import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const organizationId = searchParams.get("organizationId")?.trim();
  const status = searchParams.get("status")?.trim();

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("owner_admin_invitations")
    .select("*")
    .order("created_at", { ascending: false });

  if (organizationId) {
    query = query.eq("organization_id", organizationId);
  }
  if (status && ["pending", "accepted", "expired", "revoked"].includes(status)) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ invitations: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { origin } = new URL(request.url);
  const body = (await request.json()) as {
    organizationId?: string;
    email?: string;
    fullName?: string;
    designation?: string;
    phone?: string;
    expiresInDays?: number;
  };

  const organizationId = body.organizationId?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const fullName = body.fullName?.trim() ?? "";
  const designation = body.designation?.trim() || "Owner Admin";
  const phone = body.phone?.trim() || null;
  const expiresInDays = Math.min(Math.max(Number(body.expiresInDays || 7), 1), 30);

  if (!organizationId || !email || !fullName) {
    return NextResponse.json(
      { error: "Organization, email, and full name are required." },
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
      { error: "Selected organization does not exist." },
      { status: 404 }
    );
  }
  if (org.status === "deactivated") {
    return NextResponse.json(
      { error: "Cannot invite Owner Admin to a deactivated organization." },
      { status: 400 }
    );
  }

  // Check if user already exists in profiles
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();

  if (existingProfile) {
    const { data: existingOwner } = await admin
      .from("organization_memberships")
      .select("id, status")
      .eq("organization_id", organizationId)
      .eq("user_id", existingProfile.id)
      .eq("role_code", "owner_admin")
      .eq("status", "active")
      .maybeSingle();

    if (existingOwner) {
      return NextResponse.json(
        {
          error:
            "This user is already an active Owner Admin for the selected organization.",
        },
        { status: 409 }
      );
    }
  }

  // Prevent duplicate pending invitation for the same org & email
  const { data: existingInvite } = await admin
    .from("owner_admin_invitations")
    .select("id")
    .eq("organization_id", organizationId)
    .ilike("email", email)
    .eq("status", "pending")
    .maybeSingle();

  if (existingInvite) {
    return NextResponse.json(
      {
        error:
          "A pending Owner Admin invitation already exists for this email. Use Resend instead.",
      },
      { status: 409 }
    );
  }

  const expiresAt = new Date(
    Date.now() + expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: invitation, error: invErr } = await admin
    .from("owner_admin_invitations")
    .insert({
      organization_id: organizationId,
      email,
      full_name: fullName,
      designation,
      phone,
      status: "pending",
      invited_by_user_id: auth.ctx.userId,
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (invErr || !invitation) {
    return NextResponse.json(
      { error: invErr?.message ?? "Failed to create invitation." },
      { status: 400 }
    );
  }

  // Trigger Supabase Auth invitation email for new users (no hardcoded passwords)
  let emailDispatched = false;
  let emailNotice: string | null = null;
  const redirectTo = `${origin}/auth/callback?next=/api/platform/invitations/accept`;

  if (!existingProfile) {
    const { error: inviteAuthErr } = await admin.auth.admin.inviteUserByEmail(
      email,
      {
        redirectTo,
        data: {
          full_name: fullName,
          invited_organization_id: organizationId,
        },
      }
    );
    if (inviteAuthErr) {
      emailNotice = inviteAuthErr.message;
    } else {
      emailDispatched = true;
    }
  } else {
    emailNotice =
      "User already has a Supabase Auth account. They can sign in and accept this pending invitation at /api/platform/invitations/accept.";
  }

  await admin.rpc("write_audit_log", {
    p_actor_user_id: auth.ctx.userId,
    p_actor_role: "super_admin",
    p_organization_id: organizationId,
    p_action: "OWNER_ADMIN_INVITED",
    p_target_table: "owner_admin_invitations",
    p_target_record_id: invitation.id,
    p_before_data: null,
    p_after_data: {
      email,
      full_name: fullName,
      designation,
      expires_at: expiresAt,
      email_dispatched: emailDispatched,
    },
    p_reason: `Owner Admin invitation created for ${org.name}`,
  });

  return NextResponse.json(
    {
      invitation,
      emailDispatched,
      emailNotice,
    },
    { status: 201 }
  );
}
