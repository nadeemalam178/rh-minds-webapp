import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

async function acceptPendingInviteForCurrentUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false as const, status: 503, error: "Supabase not configured." };
  }

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user || !user.email) {
    return {
      ok: false as const,
      status: 401,
      error: "Authenticated user session required.",
    };
  }

  if (!user.email_confirmed_at) {
    return {
      ok: false as const,
      status: 403,
      error: "Please verify your email address before accepting this invitation.",
    };
  }

  const admin = createSupabaseAdminClient();
  const normalizedEmail = user.email.toLowerCase();

  // Never reactivate a suspended or deactivated global profile via invitation acceptance
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, status")
    .eq("id", user.id)
    .maybeSingle();

  if (existingProfile && existingProfile.status !== "active") {
    return {
      ok: false as const,
      status: 403,
      error: "This user account is suspended or deactivated.",
    };
  }

  // Find valid pending invitation for this authenticated user's email
  const { data: invite, error: invErr } = await admin
    .from("owner_admin_invitations")
    .select("*")
    .ilike("email", normalizedEmail)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (invErr || !invite) {
    return {
      ok: false as const,
      status: 404,
      error: "No pending Owner Admin invitation found for this account.",
    };
  }

  if (new Date(invite.expires_at).getTime() < Date.now()) {
    await admin
      .from("owner_admin_invitations")
      .update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("id", invite.id);
    return {
      ok: false as const,
      status: 410,
      error: "This invitation has expired. Ask the Platform Super Admin to resend it.",
    };
  }

  // Create profile only if not already present (preserve existing active profile data)
  if (!existingProfile) {
    await admin.from("profiles").upsert(
      {
        id: user.id,
        email: normalizedEmail,
        full_name: invite.full_name,
        phone: invite.phone ?? null,
        status: "active",
      },
      { onConflict: "id" }
    );
  }

  // Prevent duplicate active Owner Admin membership; upgrade or create membership in target org
  const { data: existingMembership } = await admin
    .from("organization_memberships")
    .select("id, role_code, status")
    .eq("organization_id", invite.organization_id)
    .eq("user_id", user.id)
    .maybeSingle();

  let membershipId: string;

  if (existingMembership) {
    const { data: updatedMem, error: memUpdErr } = await admin
      .from("organization_memberships")
      .update({
        role_code: "owner_admin",
        designation: invite.designation || "Owner Admin",
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingMembership.id)
      .select("id")
      .single();

    if (memUpdErr || !updatedMem) {
      return {
        ok: false as const,
        status: 400,
        error: memUpdErr?.message ?? "Failed to update membership.",
      };
    }
    membershipId = updatedMem.id;
  } else {
    const empCode = `OWN-${String(Date.now()).slice(-6)}`;
    const { data: createdMem, error: memInsErr } = await admin
      .from("organization_memberships")
      .insert({
        organization_id: invite.organization_id,
        user_id: user.id,
        role_code: "owner_admin",
        employee_code: empCode,
        designation: invite.designation || "Owner Admin",
        status: "active",
      })
      .select("id")
      .single();

    if (memInsErr || !createdMem) {
      return {
        ok: false as const,
        status: 400,
        error: memInsErr?.message ?? "Failed to create Owner Admin membership.",
      };
    }
    membershipId = createdMem.id;
  }

  // Mark invitation accepted
  await admin
    .from("owner_admin_invitations")
    .update({
      status: "accepted",
      accepted_user_id: user.id,
      accepted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", invite.id);

  await admin.rpc("write_audit_log", {
    p_actor_user_id: user.id,
    p_actor_role: "owner_admin",
    p_organization_id: invite.organization_id,
    p_action: "OWNER_ADMIN_ONBOARDED",
    p_target_table: "organization_memberships",
    p_target_record_id: membershipId,
    p_before_data: null,
    p_after_data: {
      invitation_id: invite.id,
      role_code: "owner_admin",
      email: normalizedEmail,
    },
    p_reason: "Completed Owner Admin invitation onboarding",
  });

  return {
    ok: true as const,
    organizationId: invite.organization_id,
    membershipId,
  };
}

export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  const res = await acceptPendingInviteForCurrentUser();
  if (!res.ok) {
    return NextResponse.redirect(
      `${origin}/dashboard?invite_error=${encodeURIComponent(res.error)}`
    );
  }
  return NextResponse.redirect(`${origin}/dashboard?onboarded=owner_admin`);
}

export async function POST() {
  const res = await acceptPendingInviteForCurrentUser();
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }
  return NextResponse.json({
    ok: true,
    organizationId: res.organizationId,
    membershipId: res.membershipId,
  });
}
